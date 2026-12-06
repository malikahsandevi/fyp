---
title: Pneumonia
labels: Pneumonia
source: MedVision AI knowledge base - clinical reference summary written for this project from standard radiology teaching and the ChestX-ray14 label definitions (Wang et al., ChestX-ray8, CVPR 2017). Educational decision support only; not a clinical guideline.
---
Pneumonia is infection of the lung parenchyma — the alveoli and surrounding tissue — most often bacterial or viral. It is one of the commonest reasons for a chest radiograph, and the film's role is to confirm the presence and extent of infection, detect complications, and follow resolution, alongside the clinical assessment.

The typical radiographic finding is airspace opacity: consolidation that may involve a whole lobe (lobar pneumonia, classically pneumococcal), be patchy and peribronchial (bronchopneumonia), or be interstitial in pattern, as in many viral and atypical infections. Air bronchograms are common within the consolidation, and parapneumonic pleural effusions are a frequent accompaniment. The CheXNet study (Rajpurkar et al., 2017) used exactly this frontal-film pneumonia task to show a deep network reaching radiologist-level detection performance, and pneumonia labels in ChestX-ray14 were mined from the corresponding reports (Wang et al., 2017).

Important caveats: radiographic change lags the illness — a film taken very early can be normal, and shadowing can persist for weeks after the patient has recovered. The same opacities can be produced by pulmonary oedema, haemorrhage, aspiration or atelectasis, so imaging alone does not prove infection; diagnosis combines symptoms, examination, laboratory results and the film. Conversely, pneumonia can be present clinically with a subtle or, in dehydrated or neutropenic patients, initially unremarkable radiograph.

Failure of pneumonia shadowing to clear on follow-up imaging (typically checked after several weeks in adults) should prompt review for an underlying obstructing lesion or a non-infectious cause. A Pneumonia flag from this system is a prompt to correlate clinically, not a stand-alone diagnosis.
