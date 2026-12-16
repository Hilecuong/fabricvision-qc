# FabricVision | Fabric quality inspection

[LeKhaCuongHUST · FabricVision Live Demo](https://hilecuong.github.io/fabricvision-qc/)

FabricVision helps a quality inspector decide which fabric images to review and where to look. The local prototype uses Python, YOLOv8 and Streamlit. The public demo lets visitors inspect sample predictions.

## Video inspection study

[View the V84 evaluation](https://hilecuong.github.io/fabricvision-qc/#video-study) · [Benchmark CSV](video-benchmark.csv) · [Live hole screening](https://hilecuong.github.io/fabricvision-qc/live.html)

The public camera screens for holes. The separate V83 research prototype also tracks possible oil stains. I replayed eight segments from three [TSFabrics sequences by Ni et al.](https://doi.org/10.6084/m9.figshare.29573381.v1) and compared V83 with V80.

| Replay | Hole precision | Hole recall | Clean frames flagged by V80 | Clean frames flagged by V83 |
|---|---:|---:|---:|---:|
| 3,686 scored frames | 97.71% | 95.17% | 2/3,425 | 2/3,425 |
| 926 retained after simulated drops | 94.03% | 91.30% | 0/859 | 8/859 |

Both versions detected 256 of 269 labeled hole regions with six false boxes on full replay. I matched regions one-to-one at IoU ≥ 0.50. Counts are per frame and can include repeated views of a defect. The second row uses a subset of the same footage, sampling every two to six frames with seed 84001. The CSV includes additional development and negative tests. Rows overlap and should be read separately.

**Release decision.** I kept the existing demo model. Oil alerts added reviews when frames were dropped, and independent oil footage is still needed. The replay figures do not measure webcam performance.

## Archived multi-class evaluation

I compared two YOLOv8n checkpoints on the same 475 FabriD test images using a confidence threshold of 0.05. The dataset contained 337 defective images and 138 clean images.

| Test result | Original | Fine-tuned |
|---|---:|---:|
| Defective images flagged for inspection | 323/337 | 313/337 |
| Clean images flagged for inspection | 50/138 | 47/138 |
| Small defects correctly localized at IoU >= 0.50 | 329/749 | 332/749 |
| Small defects correctly localized at IoU >= 0.75 | 116/749 | 116/749 |

Small defects occupy less than 1% of the image area. An image is flagged when the detector produces at least one box. Localization also requires the correct class and sufficient overlap with the reference box.

## Industrial engineering decision

I retained the original checkpoint for screening. The candidate avoided three unnecessary reviews of clean images but missed ten more defective images. Inspection workload and missed defects should be monitored together. These figures come from a public dataset. Factory throughput and labor savings have yet to be measured on a production line.

[View comparison counts](model-comparison.json)


## Downloads and experimental results

- [Windows inspection app](FabricVision-Windows.zip). Extract the archive, open FabricVision-Demo/FabricVision-Crystal and run Mo-FabricVision.cmd. Includes Python source, trained weights, sample fabric images, a sample video, and the training report. Private QC sync requires separate local configuration.
- [Experiments, predictions, notebooks and webcam benchmark](FabricVision-Experiments.zip). Extract alongside the Windows package. Run `node Trial/review-budget.cjs` to reproduce the review-budget comparison from saved predictions. For fresh inference, supply the prepared FabriD splits via FABRID_DATA and extract weights/best.pt from the Windows app's FabricVision_full_results.zip to YOLO-finetune/original.pt.
- [Small-defect review results](review-budget-results.json). On the previously inspected FabriD test split, a second pass on flagged images localized 356/749 small defects versus 329/749 for the baseline. It added 182 proposed boxes; review time still needs to be measured.
- [Missing-yarn experiment](yarn-review-results.json). A rotated second pass raised small missing-yarn matches from 4/33 to 6/33, while missing-yarn boxes on clean images rose from 51 to 145. The live demo uses the original model.
- FabriD v5 sample images and annotations: Sabbir Ahmed et al., [dataset and license](https://data.mendeley.com/datasets/vncdwps24r/5). Video credits accompany the Windows demo. See [webcam and model notices](webcam-notices.txt).
