# Request for written guidance on Browse API listing photos

**Subject** — Permitted use of Browse API photos for physical video game searches

Hello eBay Developer Support,

I’m developing GrailRaven, a private UK pilot to help collectors find specific physical game releases and click through to eBay to buy them. I’m considering a future subscription service. We have kept automated analysis of eBay listing photos disabled.

Could you route this question to the team responsible for API licensing and confirm in writing which of the following, if any, would be permitted under our Browse API access and Section 9(10) of the API License Agreement?

1. During a user-initiated search or inspection, fetch a listing photo using an image URL returned by the Browse API and decode a printed barcode using conventional image processing.
2. Read printed serial numbers, packaging language and booklet headings with a fixed local OCR engine, without training or fine-tuning.
3. Compare visible artwork against independently authorised reference artwork using deterministic feature matching. Separately, would inference with an existing object detection model to identify a visible booklet or disc require additional permission?
4. Use these provisional observations to sort results and display a short explanation beside the attributed listing and link to eBay, for example “Manual may be visible. Check seller photos.”

Our proposal is to process images in memory on our own server, discard them immediately, retain observations only for the current search (up to five minutes), and avoid external AI services, training, datasets, permanent storage and redistribution. We would leave uncertain observations unconfirmed and would not use them to trigger automatic alerts.

If any of these uses require prior written permission or a separate agreement, could you identify the approval process and any limits on fetching, processing and displaying the results? Please distinguish permitted display of seller photos from permission to analyse them.

Thank you,

GrailRaven
