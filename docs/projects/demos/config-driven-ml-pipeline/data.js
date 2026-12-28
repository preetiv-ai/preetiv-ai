window.D = {
"study": {
"bikes": {
"head": "task: regression\nseed: 7\n\ndata:\n  source: {use: csv, path: ../data/bikes.csv}\n  target: rentals\n  dates: [when]\n  drop: %s",
"tail": "training: {folds: 3}\n\nmetrics: [mae, rmse, r2]",
"parts": {
"drop": {
"Left out": "[casual, registered]",
"Left in": "[]"
},
"split": {
"Latest hours": "split: {use: time, column: when, test: 0.2}",
"Random hours": "split: {use: random, test: 0.2}"
},
"features": {
"As numbers": "features:\n  - columns: when\n    steps:\n      - use: date_parts\n        parts: [year, month, day_of_week, hour]\n      - scale\n  - columns: other\n    steps: scale",
"One column per value": "features:\n  - columns: when\n    steps:\n      - use: date_parts\n        parts: [year, month, day_of_week, hour]\n      - onehot\n  - columns: other\n    steps: scale"
},
"model": {
"Linear": "use: linear",
"Random forest": "use: random_forest\n  n_estimators: 100\n  min_samples_leaf: 5\n  n_jobs: 1",
"LightGBM": "use: lightgbm\n  n_estimators: 300\n  learning_rate: 0.05\n  n_jobs: 1",
"XGBoost": "use: xgboost\n  n_estimators: 300\n  learning_rate: 0.05\n  n_jobs: 1",
"Neural net": "use: neural_net\n  hidden_layer_sizes: [64, 32]\n  early_stopping: true"
}
}
},
"credit": {
"head": "task: classification\nseed: 7\n\ndata:\n  source: {use: csv, path: ../data/credit.csv}\n  target: defaulted\n  drop: [id]",
"tail": "metrics: [average_precision, recall, precision]",
"parts": {
"training": {
"As they are": "training: {folds: 3}",
"Late payers count more": "training: {folds: 3, balance: true}"
},
"features": {
"Scaled": "features:\n  - columns: [sex, education, marriage]\n    steps: onehot\n  - columns: other\n    steps: scale",
"Log, then scaled": "features:\n  - columns: [sex, education, marriage]\n    steps: onehot\n  - columns: other\n    steps: [log, scale]"
},
"model": {
"Linear": "use: linear\n  max_iter: 1000",
"Random forest": "use: random_forest\n  n_estimators: 100\n  min_samples_leaf: 5\n  n_jobs: 1",
"LightGBM": "use: lightgbm\n  n_estimators: 300\n  learning_rate: 0.05\n  n_jobs: 1",
"XGBoost": "use: xgboost\n  n_estimators: 300\n  learning_rate: 0.05\n  n_jobs: 1",
"Neural net": "use: neural_net\n  hidden_layer_sizes: [64, 32]\n  early_stopping: true"
}
}
},
"messages": {
"head": "task: classification\nseed: 7\n\ndata:\n  source: {use: parquet, path: ../data/messages.parquet}\n  target: topic\n\nsplit: {use: column, column: part}",
"tail": "training: {folds: 3}\n\nmetrics: [accuracy, macro_f1]",
"parts": {
"features": {
"Words": "features:\n  - columns: message\n    steps: {use: tfidf, sublinear_tf: true}",
"Words and pairs": "features:\n  - columns: message\n    steps:\n      use: tfidf\n      sublinear_tf: true\n      ngram_range: [1, 2]",
"Letter groups": "features:\n  - columns: message\n    steps:\n      use: tfidf\n      sublinear_tf: true\n      analyzer: char_wb\n      ngram_range: [2, 5]\n      min_df: 3"
},
"model": {
"Linear": "use: linear\n  alpha: 0.1\n  max_iter: 1000",
"SVM": "use: svm",
"Naive Bayes": "use: naive_bayes",
"Nearest messages": "use: knn\n  n_neighbors: 7\n  metric: cosine\n  n_jobs: 1",
"Random forest": "use: random_forest\n  n_estimators: 100\n  n_jobs: 1"
}
}
}
},
"order": [
"split",
"features",
"model",
"training"
],
"runs": {
"bikes|Left out|Latest hours|As numbers|Random forest": {
"test": {
"mae": 47.0836,
"rmse": 72.5679,
"r2": 0.8917
},
"base": 182.8777,
"fit": 2.8,
"notes": []
},
"bikes|Left out|Latest hours|As numbers|Neural net": {
"test": {
"mae": 78.4683,
"rmse": 101.5114,
"r2": 0.788
},
"base": 182.8777,
"fit": 5.44,
"notes": []
},
"bikes|Left out|Latest hours|One column per value|Random forest": {
"test": {
"mae": 59.5454,
"rmse": 89.1372,
"r2": 0.8366
},
"base": 182.8777,
"fit": 26.52,
"notes": []
},
"bikes|Left out|Latest hours|One column per value|Neural net": {
"test": {
"mae": 46.5288,
"rmse": 68.819,
"r2": 0.9026
},
"base": 182.8777,
"fit": 7.82,
"notes": []
},
"bikes|Left out|Random hours|As numbers|Random forest": {
"test": {
"mae": 27.0327,
"rmse": 45.217,
"r2": 0.9375
},
"base": 136.54,
"fit": 2.82,
"notes": [
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left out|Random hours|As numbers|Neural net": {
"test": {
"mae": 38.6528,
"rmse": 58.3,
"r2": 0.896
},
"base": 136.54,
"fit": 5.52,
"notes": [
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left out|Random hours|One column per value|Random forest": {
"test": {
"mae": 37.2129,
"rmse": 58.3932,
"r2": 0.8957
},
"base": 136.54,
"fit": 33.66,
"notes": [
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left out|Random hours|One column per value|Neural net": {
"test": {
"mae": 25.436,
"rmse": 41.1459,
"r2": 0.9482
},
"base": 136.54,
"fit": 9.85,
"notes": [
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left in|Latest hours|As numbers|Random forest": {
"test": {
"mae": 2.7618,
"rmse": 9.6878,
"r2": 0.9981
},
"base": 182.8777,
"fit": 3.67,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?"
]
},
"bikes|Left in|Latest hours|As numbers|Neural net": {
"test": {
"mae": 5.0847,
"rmse": 6.5875,
"r2": 0.9991
},
"base": 182.8777,
"fit": 1.12,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?"
]
},
"bikes|Left in|Latest hours|One column per value|Random forest": {
"test": {
"mae": 2.7597,
"rmse": 9.6807,
"r2": 0.9981
},
"base": 182.8777,
"fit": 32.51,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?"
]
},
"bikes|Left in|Latest hours|One column per value|Neural net": {
"test": {
"mae": 2.1333,
"rmse": 3.3947,
"r2": 0.9998
},
"base": 182.8777,
"fit": 1.51,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?"
]
},
"bikes|Left in|Random hours|As numbers|Random forest": {
"test": {
"mae": 0.995,
"rmse": 2.8274,
"r2": 0.9998
},
"base": 136.54,
"fit": 3.98,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?",
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left in|Random hours|As numbers|Neural net": {
"test": {
"mae": 2.8601,
"rmse": 4.1524,
"r2": 0.9995
},
"base": 136.54,
"fit": 1.08,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?",
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left in|Random hours|One column per value|Random forest": {
"test": {
"mae": 0.9865,
"rmse": 2.8139,
"r2": 0.9998
},
"base": 136.54,
"fit": 41.49,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?",
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left in|Random hours|One column per value|Neural net": {
"test": {
"mae": 1.8415,
"rmse": 2.6681,
"r2": 0.9998
},
"base": 136.54,
"fit": 1.51,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?",
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"credit|As they are|Scaled|Random forest": {
"test": {
"average_precision": 0.5779,
"recall": 0.3824,
"precision": 0.6805
},
"base": 0.2213,
"fit": 4.64,
"notes": []
},
"credit|As they are|Scaled|Neural net": {
"test": {
"average_precision": 0.5629,
"recall": 0.408,
"precision": 0.6679
},
"base": 0.2213,
"fit": 1.42,
"notes": []
},
"credit|As they are|Log, then scaled|Random forest": {
"test": {
"average_precision": 0.5777,
"recall": 0.3816,
"precision": 0.6838
},
"base": 0.2213,
"fit": 5.34,
"notes": []
},
"credit|As they are|Log, then scaled|Neural net": {
"test": {
"average_precision": 0.5576,
"recall": 0.3899,
"precision": 0.6645
},
"base": 0.2213,
"fit": 1.24,
"notes": []
},
"credit|Late payers count more|Scaled|Random forest": {
"test": {
"average_precision": 0.5785,
"recall": 0.6003,
"precision": 0.5109
},
"base": 0.2213,
"fit": 4.56,
"notes": []
},
"credit|Late payers count more|Scaled|Neural net": {
"test": {
"average_precision": 0.5597,
"recall": 0.6176,
"precision": 0.4869
},
"base": 0.2213,
"fit": 2.42,
"notes": []
},
"credit|Late payers count more|Log, then scaled|Random forest": {
"test": {
"average_precision": 0.5787,
"recall": 0.6018,
"precision": 0.5109
},
"base": 0.2213,
"fit": 5.36,
"notes": []
},
"credit|Late payers count more|Log, then scaled|Neural net": {
"test": {
"average_precision": 0.5583,
"recall": 0.6674,
"precision": 0.4527
},
"base": 0.2213,
"fit": 3.11,
"notes": []
},
"messages|Words|Random forest": {
"test": {
"accuracy": 0.8672,
"macro_f1": 0.8669
},
"base": 0.013,
"fit": 8.19,
"notes": []
},
"messages|Words and pairs|Random forest": {
"test": {
"accuracy": 0.8601,
"macro_f1": 0.8597
},
"base": 0.013,
"fit": 14.93,
"notes": []
},
"messages|Letter groups|Random forest": {
"test": {
"accuracy": 0.8636,
"macro_f1": 0.8636
},
"base": 0.013,
"fit": 20.43,
"notes": []
},
"bikes|Left out|Latest hours|As numbers|Linear": {
"test": {
"mae": 138.3947,
"rmse": 183.3844,
"r2": 0.3082
},
"base": 182.8777,
"fit": 0.02,
"notes": []
},
"bikes|Left out|Latest hours|As numbers|LightGBM": {
"test": {
"mae": 40.8291,
"rmse": 63.5763,
"r2": 0.9169
},
"base": 182.8777,
"fit": 0.4,
"notes": []
},
"bikes|Left out|Latest hours|As numbers|XGBoost": {
"test": {
"mae": 43.4594,
"rmse": 67.0138,
"r2": 0.9076
},
"base": 182.8777,
"fit": 0.45,
"notes": []
},
"bikes|Left out|Latest hours|One column per value|Linear": {
"test": {
"mae": 98.9321,
"rmse": 134.3304,
"r2": 0.6288
},
"base": 182.8777,
"fit": 0.04,
"notes": []
},
"bikes|Left out|Latest hours|One column per value|LightGBM": {
"test": {
"mae": 48.3452,
"rmse": 71.2186,
"r2": 0.8957
},
"base": 182.8777,
"fit": 0.44,
"notes": []
},
"bikes|Left out|Latest hours|One column per value|XGBoost": {
"test": {
"mae": 55.1921,
"rmse": 80.2692,
"r2": 0.8675
},
"base": 182.8777,
"fit": 0.55,
"notes": []
},
"bikes|Left out|Random hours|As numbers|Linear": {
"test": {
"mae": 106.8255,
"rmse": 143.1851,
"r2": 0.3729
},
"base": 136.54,
"fit": 0.01,
"notes": [
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left out|Random hours|As numbers|LightGBM": {
"test": {
"mae": 24.306,
"rmse": 39.3917,
"r2": 0.9525
},
"base": 136.54,
"fit": 0.46,
"notes": [
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left out|Random hours|As numbers|XGBoost": {
"test": {
"mae": 25.3119,
"rmse": 41.3888,
"r2": 0.9476
},
"base": 136.54,
"fit": 0.38,
"notes": [
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left out|Random hours|One column per value|Linear": {
"test": {
"mae": 76.0883,
"rmse": 102.9403,
"r2": 0.6759
},
"base": 136.54,
"fit": 0.03,
"notes": [
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left out|Random hours|One column per value|LightGBM": {
"test": {
"mae": 30.1308,
"rmse": 46.2064,
"r2": 0.9347
},
"base": 136.54,
"fit": 0.44,
"notes": [
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left out|Random hours|One column per value|XGBoost": {
"test": {
"mae": 34.1458,
"rmse": 51.4106,
"r2": 0.9192
},
"base": 136.54,
"fit": 0.57,
"notes": [
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left in|Latest hours|As numbers|Linear": {
"test": {
"mae": 0.0129,
"rmse": 0.0177,
"r2": 1.0
},
"base": 182.8777,
"fit": 0.02,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?"
]
},
"bikes|Left in|Latest hours|As numbers|LightGBM": {
"test": {
"mae": 2.8722,
"rmse": 8.7843,
"r2": 0.9984
},
"base": 182.8777,
"fit": 0.49,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?"
]
},
"bikes|Left in|Latest hours|As numbers|XGBoost": {
"test": {
"mae": 3.42,
"rmse": 10.7183,
"r2": 0.9976
},
"base": 182.8777,
"fit": 0.41,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?"
]
},
"bikes|Left in|Latest hours|One column per value|Linear": {
"test": {
"mae": 0.0722,
"rmse": 0.0938,
"r2": 1.0
},
"base": 182.8777,
"fit": 0.03,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?"
]
},
"bikes|Left in|Latest hours|One column per value|LightGBM": {
"test": {
"mae": 2.8818,
"rmse": 8.8497,
"r2": 0.9984
},
"base": 182.8777,
"fit": 0.42,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?"
]
},
"bikes|Left in|Latest hours|One column per value|XGBoost": {
"test": {
"mae": 3.4943,
"rmse": 10.926,
"r2": 0.9975
},
"base": 182.8777,
"fit": 0.65,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?"
]
},
"bikes|Left in|Random hours|As numbers|Linear": {
"test": {
"mae": 0.0098,
"rmse": 0.0136,
"r2": 1.0
},
"base": 136.54,
"fit": 0.02,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?",
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left in|Random hours|As numbers|LightGBM": {
"test": {
"mae": 1.4728,
"rmse": 3.0366,
"r2": 0.9997
},
"base": 136.54,
"fit": 0.51,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?",
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left in|Random hours|As numbers|XGBoost": {
"test": {
"mae": 1.4976,
"rmse": 3.9818,
"r2": 0.9995
},
"base": 136.54,
"fit": 0.39,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?",
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left in|Random hours|One column per value|Linear": {
"test": {
"mae": 0.059,
"rmse": 0.0744,
"r2": 1.0
},
"base": 136.54,
"fit": 0.04,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?",
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left in|Random hours|One column per value|LightGBM": {
"test": {
"mae": 1.5159,
"rmse": 3.1352,
"r2": 0.9997
},
"base": 136.54,
"fit": 0.51,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?",
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"bikes|Left in|Random hours|One column per value|XGBoost": {
"test": {
"mae": 1.4872,
"rmse": 4.0192,
"r2": 0.9995
},
"base": 136.54,
"fit": 0.43,
"notes": [
"registered follows rentals almost exactly (correlation 0.97). Will you have it when you predict?",
"when is a date and the split is random, so the model trains on rows from after the ones it is tested on"
]
},
"credit|As they are|Scaled|Linear": {
"test": {
"average_precision": 0.5305,
"recall": 0.2511,
"precision": 0.7517
},
"base": 0.2213,
"fit": 0.14,
"notes": []
},
"credit|As they are|Scaled|LightGBM": {
"test": {
"average_precision": 0.5762,
"recall": 0.3839,
"precision": 0.6823
},
"base": 0.2213,
"fit": 0.95,
"notes": []
},
"credit|As they are|Scaled|XGBoost": {
"test": {
"average_precision": 0.5777,
"recall": 0.3891,
"precision": 0.688
},
"base": 0.2213,
"fit": 1.2,
"notes": []
},
"credit|As they are|Log, then scaled|Linear": {
"test": {
"average_precision": 0.5238,
"recall": 0.2677,
"precision": 0.6947
},
"base": 0.2213,
"fit": 0.16,
"notes": []
},
"credit|As they are|Log, then scaled|LightGBM": {
"test": {
"average_precision": 0.5776,
"recall": 0.3824,
"precision": 0.6907
},
"base": 0.2213,
"fit": 1.32,
"notes": []
},
"credit|As they are|Log, then scaled|XGBoost": {
"test": {
"average_precision": 0.5777,
"recall": 0.3891,
"precision": 0.688
},
"base": 0.2213,
"fit": 1.09,
"notes": []
},
"credit|Late payers count more|Scaled|Linear": {
"test": {
"average_precision": 0.5272,
"recall": 0.6561,
"precision": 0.3812
},
"base": 0.2213,
"fit": 0.14,
"notes": []
},
"credit|Late payers count more|Scaled|LightGBM": {
"test": {
"average_precision": 0.5768,
"recall": 0.6418,
"precision": 0.4855
},
"base": 0.2213,
"fit": 0.88,
"notes": []
},
"credit|Late payers count more|Scaled|XGBoost": {
"test": {
"average_precision": 0.5763,
"recall": 0.6365,
"precision": 0.4856
},
"base": 0.2213,
"fit": 1.14,
"notes": []
},
"credit|Late payers count more|Log, then scaled|Linear": {
"test": {
"average_precision": 0.5186,
"recall": 0.6478,
"precision": 0.4306
},
"base": 0.2213,
"fit": 0.1,
"notes": []
},
"credit|Late payers count more|Log, then scaled|LightGBM": {
"test": {
"average_precision": 0.5751,
"recall": 0.644,
"precision": 0.4811
},
"base": 0.2213,
"fit": 1.26,
"notes": []
},
"credit|Late payers count more|Log, then scaled|XGBoost": {
"test": {
"average_precision": 0.5763,
"recall": 0.6365,
"precision": 0.4856
},
"base": 0.2213,
"fit": 1.15,
"notes": []
},
"messages|Words|Linear": {
"test": {
"accuracy": 0.9003,
"macro_f1": 0.9004
},
"base": 0.013,
"fit": 1.7,
"notes": []
},
"messages|Words|SVM": {
"test": {
"accuracy": 0.8948,
"macro_f1": 0.8947
},
"base": 0.013,
"fit": 0.59,
"notes": []
},
"messages|Words|Naive Bayes": {
"test": {
"accuracy": 0.7006,
"macro_f1": 0.6889
},
"base": 0.013,
"fit": 0.14,
"notes": []
},
"messages|Words|Nearest messages": {
"test": {
"accuracy": 0.8094,
"macro_f1": 0.8089
},
"base": 0.013,
"fit": 0.08,
"notes": []
},
"messages|Words and pairs|Linear": {
"test": {
"accuracy": 0.8938,
"macro_f1": 0.8942
},
"base": 0.013,
"fit": 12.66,
"notes": []
},
"messages|Words and pairs|SVM": {
"test": {
"accuracy": 0.8938,
"macro_f1": 0.894
},
"base": 0.013,
"fit": 0.81,
"notes": []
},
"messages|Words and pairs|Naive Bayes": {
"test": {
"accuracy": 0.799,
"macro_f1": 0.7934
},
"base": 0.013,
"fit": 0.32,
"notes": []
},
"messages|Words and pairs|Nearest messages": {
"test": {
"accuracy": 0.7643,
"macro_f1": 0.7641
},
"base": 0.013,
"fit": 0.16,
"notes": []
},
"messages|Letter groups|Linear": {
"test": {
"accuracy": 0.9097,
"macro_f1": 0.9097
},
"base": 0.013,
"fit": 12.94,
"notes": []
},
"messages|Letter groups|SVM": {
"test": {
"accuracy": 0.9058,
"macro_f1": 0.9055
},
"base": 0.013,
"fit": 2.92,
"notes": []
},
"messages|Letter groups|Naive Bayes": {
"test": {
"accuracy": 0.7318,
"macro_f1": 0.7203
},
"base": 0.013,
"fit": 0.72,
"notes": []
},
"messages|Letter groups|Nearest messages": {
"test": {
"accuracy": 0.8364,
"macro_f1": 0.8357
},
"base": 0.013,
"fit": 0.84,
"notes": []
}
},
"mistakes": [
{
"mistake": "Setting misspelled",
"line": "learning_rte: 0.05",
"ours": "caught",
"message": "config.yaml:16: model.learning_rte: is not a setting of lightgbm. Did you mean 'learning_rate'?",
"seconds": 0.0,
"plain": "ran",
"detail": "AUC 0.7749"
},
{
"mistake": "Setting from another library",
"line": "gamma: 5",
"ours": "caught",
"message": "config.yaml:18: model.gamma: is not a setting of lightgbm.",
"seconds": 0.0,
"plain": "ran",
"detail": "AUC 0.7793"
},
{
"mistake": "Setting written twice",
"line": "learning_rate: 0.5",
"ours": "caught",
"message": "config.yaml:18: model.learning_rate: is written twice, so one of them would be ignored",
"seconds": 0.0,
"plain": "ran",
"detail": "AUC 0.7437"
},
{
"mistake": "Section misspelled",
"line": "sede: 7",
"ours": "caught",
"message": "config.yaml:2: sede: is not a setting here. Did you mean 'seed'?",
"seconds": 0.0,
"plain": "ran",
"detail": "AUC 0.7818"
},
{
"mistake": "Setting in the wrong section",
"line": "test: 0.2, seed: 3",
"ours": "caught",
"message": "config.yaml:7: split.seed: is not a setting of random.",
"seconds": 0.0,
"plain": "ran",
"detail": "AUC 0.7793"
},
{
"mistake": "Words where a number belongs",
"line": "n_estimators: many",
"ours": "caught",
"message": "config.yaml:15: model.n_estimators: must be a whole number, not 'many'",
"seconds": 0.0,
"plain": "stopped",
"detail": "TypeError: '<=' not supported between instances of 'str' and 'int'"
},
{
"mistake": "0,05 with a comma",
"line": "learning_rate: 0,05",
"ours": "caught",
"message": "config.yaml:16: model.learning_rate: must be a number, not '0,05'",
"seconds": 0.0,
"plain": "stopped",
"detail": "LightGBMError: Parameter learning_rate should be of type double, got \"0,05\""
},
{
"mistake": "Half a tree",
"line": "n_estimators: 100.5",
"ours": "caught",
"message": "config.yaml:15: model.n_estimators: must be a whole number, not 100.5",
"seconds": 0.0,
"plain": "stopped",
"detail": "LightGBMError: Parameter num_iterations should be of type int, got \"100.5\""
},
{
"mistake": "Test share of 20, not 0.2",
"line": "test: 20",
"ours": "caught",
"message": "config.yaml:7: split: test must be between 0 and 1, not 20",
"seconds": 0.0,
"plain": "ran",
"detail": "AUC 0.7969"
},
{
"mistake": "Column misspelled",
"line": "credit_limt",
"ours": "caught",
"message": "config.yaml:11: features.1.columns.0: there is no column 'credit_limt'. Did you mean 'credit_limit'?",
"seconds": 0.03,
"plain": "stopped",
"detail": "ValueError: Some column names are not columns of the dataframe: {'credit_limt'}"
},
{
"mistake": "Column to drop misspelled",
"line": "drop: [idd]",
"ours": "caught",
"message": "config.yaml:6: data.drop.0: there is no column 'idd'. Did you mean 'id'?",
"seconds": 0.03,
"plain": "stopped",
"detail": "KeyError: \"['idd'] not found in axis\""
},
{
"mistake": "Target misspelled",
"line": "target: default",
"ours": "caught",
"message": "config.yaml:5: data.target: there is no column 'default'. Did you mean 'defaulted'?",
"seconds": 0.02,
"plain": "stopped",
"detail": "KeyError: 'default'"
},
{
"mistake": "Target used as a feature",
"line": "defaulted, credit_limit",
"ours": "caught",
"message": "config.yaml:11: features.1.columns.0: is the target, so the model would be given the answer",
"seconds": 0.03,
"plain": "stopped",
"detail": "ValueError: Some column names are not columns of the dataframe: {'defaulted'}"
},
{
"mistake": "Metric misspelled",
"line": "roc_acu]",
"ours": "caught",
"message": "config.yaml:18: metrics.0: there is no metric called 'roc_acu'. Did you mean 'roc_auc'?",
"seconds": 0.0,
"plain": "stopped after training",
"detail": "KeyError: 'roc_acu'"
},
{
"mistake": "Second metric misspelled",
"line": "roc_auc, avg_precision]",
"ours": "caught",
"message": "config.yaml:18: metrics.1: there is no metric called 'avg_precision'. Did you mean 'average_precision'?",
"seconds": 0.0,
"plain": "stopped after training",
"detail": "KeyError: 'avg_precision'"
},
{
"mistake": "Model misspelled",
"line": "use: lightgmb",
"ours": "caught",
"message": "config.yaml:14: model.use: there is no model called 'lightgmb'. Did you mean 'lightgbm'?",
"seconds": 0.0,
"plain": "stopped",
"detail": "KeyError: 'lightgmb'"
},
{
"mistake": "Model changed, old settings kept",
"line": "use: linear",
"ours": "caught",
"message": "config.yaml:15: model.n_estimators: is not a setting of linear.\nconfig.yaml:16: model.learning_rate: is not a setting of linear.\nconfig.yaml:17: model.num_leaves: is not a setting of linear.",
"seconds": 0.0,
"plain": "stopped",
"detail": "TypeError: LogisticRegression.__init__() got an unexpected keyword argument 'n_estimators'"
},
{
"mistake": "File path wrong",
"line": "credits.csv",
"ours": "caught",
"message": "config.yaml:4: data.source: can't be read: [Errno 2] No such file or directory: 'data/credits.csv'",
"seconds": 0.0,
"plain": "stopped",
"detail": "FileNotFoundError: [Errno 2] No such file or directory: 'data/credits.csv'"
}
]
}
