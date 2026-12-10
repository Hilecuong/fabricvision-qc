from pathlib import Path
import json, random, sys, shutil, zipfile, os
root=Path(__file__).resolve().parent
out=root/"YOLO-finetune"
out.mkdir(exist_ok=True)
os.environ["YOLO_CONFIG_DIR"]=str(out/"settings")
os.environ["YOLO_OFFLINE"]="true"
import torch,yaml
from ultralytics import YOLO
base=root
data=Path(os.environ.get("FABRID_DATA", root/"data"))
sys.path.insert(0,str(base/"Trial"))
from small_defects import match
rng=random.Random(1210)
def records(split):
    return [json.loads(line) for line in (root/f"Trial/{split}-predictions.jsonl").read_text().splitlines()]
def predict(model,image):
    r=model.predict(str(image),conf=.05,iou=.7,imgsz=640,device="cpu",verbose=False)[0]
    return [[int(b.cls.item()), b.conf.item(), *b.xyxyn[0].tolist()] for b in r.boxes]
def copy_pair(image,split):
    for kind,src in [('images',image),('labels',image.parent.parent/'labels'/(image.stem+'.txt'))]:
        dest=out/'data'/split/kind
        dest.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(src,dest/src.name)
def score(rows):
    stats=dict(small50=0,small75=0,boxes=0,correct=0,clean_flags=0,defect_flags=0)
    for row in rows:
        gt,p=row['gt'],row['pred']
        small={i for i,(_,x,y,X,Y) in enumerate(gt) if (X-x)*(Y-y)<.01}
        hits=match(p,gt,.5)
        stats['small50']+=len(small&hits)
        stats['small75']+=len(small&match(p,gt,.75))
        stats['boxes']+=len(p)
        stats['correct']+=len(hits)
        stats['defect_flags' if gt else 'clean_flags']+=bool(p)
    return stats
def main():
    torch.set_num_threads(4)
    with zipfile.ZipFile(root/'FabricVision-Demo/FabricVision-Crystal/FabricVision_full_results.zip') as z:
        (out/'original.pt').write_bytes(z.read('weights/best.pt'))
    model=YOLO(str(out/'original.pt'))
    small=[]; clean=[]; other=[]
    for image in sorted((data/'train/images').glob('*')):
        labels=(data/'train/labels'/(image.stem+'.txt')).read_text().splitlines()
        areas=[float(row.split()[3])*float(row.split()[4]) for row in labels if row.strip()]
        (clean if not areas else small if min(areas)<.01 else other).append(image)
    negatives=rng.sample(clean,min(96,len(clean)))
    negatives.sort(key=lambda im:max((b[1] for b in predict(model,im)),default=0),reverse=True)
    selected=rng.sample(small,80)+negatives[:32]+rng.sample(other,16)
    for im in selected: copy_pair(im,'train')
    for row in rng.sample(records('val'),48): copy_pair(data/'val/images'/row['image'],'val')
    spec=out/'data.yaml'
    spec.write_text(yaml.safe_dump(dict(path=str(out/'data'),train='train/images',val='val/images',names=model.names)))
    model=YOLO(str(out/"original.pt"))
    model.train(data=str(spec),epochs=3,imgsz=640,batch=4,workers=0,device='cpu',freeze=18,optimizer='AdamW',warmup_epochs=0,lr0=.00015,weight_decay=.0005,box=9.,dfl=1.8,mosaic=0,scale=.12,translate=.03,plots=False,amp=False,seed=1210,project=str(out),name='weights_refit',exist_ok=True,verbose=False)
    best=YOLO(str(out/'weights_refit/weights/best.pt'))
    for split in ['val','test']:
        rows=records(split)
        old=score(rows)
        for row in rows: row['pred']=predict(best,data/split/'images'/row['image'])
        (out/f'{split}-results.json').write_text(json.dumps(dict(old=old,new=score(rows)),indent=2))
        (out/f'{split}-predictions.jsonl').write_text('\n'.join(map(json.dumps,rows)))
if __name__=='__main__': main()

