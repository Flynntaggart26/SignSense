# Training status

The training pipeline is implemented, but model selection and final evaluation are blocked until 375 real independent trials are collected (five sessions × 75). No synthetic model weights or parity probabilities are shipped. Keep `public/model.json` and `tests/parity.json` absent until real CSVs are available and the notebook completes successfully.

The notebook reserves session 5 for final evaluation, ranks logistic regression at C=0.1 and C=1 against SGD log-loss using leave-one-session-out macro F1 on sessions 1–4, then reports confusion matrix, macro F1, and per-class recall for session 5. Training data are single-person and should not be treated as evidence of general accuracy across people.

No CSV files are present in `data/`, so final metrics and exports have not been produced. `public/model.json` and `tests/parity.json` are intentionally absent; live classifier controls and parity verification must remain blocked until real collection data are available.
