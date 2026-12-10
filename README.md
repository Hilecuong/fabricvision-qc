# FabricVision | Fabric quality inspection

[Open the interactive sample demo](https://fabricvision-cuong.bluishbaton9.chatgpt.site/)

FabricVision helps a quality inspector decide which fabric images to review and where to look. The local prototype uses Python, YOLOv8 and Streamlit. The public demo lets visitors inspect sample predictions.

## What I evaluated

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
