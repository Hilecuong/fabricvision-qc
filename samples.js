window.FABRICVISION = {
  "samples": [
    {
      "id": "hole",
      "title": "Hole in woven fabric",
      "image": "samples/hole.jpg",
      "width": 360,
      "height": 640,
      "truth": "NG",
      "truthClasses": [
        "hole Defect"
      ],
      "sourceName": "IMG_20260506_025753_jpg.rf.57e050b15c830e75e60b28b54bc531f7.jpg",
      "boxes": [
        {
          "box": [
            0.4245867431163788,
            0.3323192000389099,
            0.46471497416496277,
            0.3839690685272217
          ],
          "score": 0.3958127200603485,
          "class": 1
        },
        {
          "box": [
            0.42180711030960083,
            0.329571008682251,
            0.4771195352077484,
            0.38614422082901
          ],
          "score": 0.19007252156734467,
          "class": 1
        },
        {
          "box": [
            0.7857676148414612,
            0.30714544653892517,
            0.8176048994064331,
            0.3390780985355377
          ],
          "score": 0.10030414164066315,
          "class": 1
        },
        {
          "box": [
            0.20825538039207458,
            0.17515794932842255,
            0.2795921862125397,
            0.20692536234855652
          ],
          "score": 0.07261979579925537,
          "class": 1
        },
        {
          "box": [
            0.4101564586162567,
            0.32193124294281006,
            0.49623435735702515,
            0.3952454924583435
          ],
          "score": 0.034843895584344864,
          "class": 1
        },
        {
          "box": [
            0.2061399221420288,
            0.17426514625549316,
            0.28206866979599,
            0.21744561195373535
          ],
          "score": 0.020975209772586823,
          "class": 1
        }
      ]
    },
    {
      "id": "clean",
      "title": "Clean fabric",
      "image": "samples/clean.jpg",
      "thumbnail": "samples/clean-thumb.jpg",
      "width": 640,
      "height": 480,
      "truth": "OK",
      "truthClasses": [],
      "sourceName": "F001_clean_Far_JPG.rf.143803bae7ca0e323a6ace70a1e2b296.jpg",
      "boxes": []
    },
    {
      "id": "false-review",
      "title": "Clean fabric flagged",
      "image": "samples/false-review.jpg",
      "thumbnail": "samples/false-review-thumb.jpg",
      "width": 640,
      "height": 360,
      "truth": "OK",
      "truthClasses": [],
      "sourceName": "IMG_20260505_232309_jpg.rf.6c1ab8e2605ffe71e02356f7dc93bee9.jpg",
      "boxes": [
        {
          "box": [
            0.05949676036834717,
            0.375260591506958,
            0.10366815328598022,
            0.4232845604419708
          ],
          "score": 0.5059776306152344,
          "class": 1
        },
        {
          "box": [
            0.05766873434185982,
            0.3691575825214386,
            0.10800403356552124,
            0.4325178265571594
          ],
          "score": 0.09789372980594635,
          "class": 1
        }
      ]
    }
  ],
  "labels": [
    "Needle Mark Defect",
    "hole Defect",
    "missing yarn Defect",
    "stain Defect"
  ],
  "baseline": {
    "defective": 337,
    "clean": 138,
    "defect_flags": 323,
    "clean_flags": 50
  },
  "threshold": 0.08,
  "validation": [
    {
      "threshold": 0.05,
      "recall": 0.9589905362776026,
      "falseReview": 0.30128205128205127
    },
    {
      "threshold": 0.1,
      "recall": 0.8738170347003155,
      "falseReview": 0.16025641025641027
    },
    {
      "threshold": 0.15,
      "recall": 0.7570977917981072,
      "falseReview": 0.10256410256410256
    },
    {
      "threshold": 0.2,
      "recall": 0.6750788643533123,
      "falseReview": 0.07692307692307693
    },
    {
      "threshold": 0.25,
      "recall": 0.6025236593059937,
      "falseReview": 0.05128205128205128
    },
    {
      "threshold": 0.3,
      "recall": 0.5205047318611987,
      "falseReview": 0.03205128205128205
    },
    {
      "threshold": 0.35,
      "recall": 0.43217665615141954,
      "falseReview": 0
    },
    {
      "threshold": 0.4,
      "recall": 0.39747634069400634,
      "falseReview": 0
    },
    {
      "threshold": 0.45,
      "recall": 0.35646687697160884,
      "falseReview": 0
    },
    {
      "threshold": 0.5,
      "recall": 0.3249211356466877,
      "falseReview": 0
    },
    {
      "threshold": 0.55,
      "recall": 0.29337539432176657,
      "falseReview": 0
    },
    {
      "threshold": 0.6,
      "recall": 0.22712933753943218,
      "falseReview": 0
    },
    {
      "threshold": 0.65,
      "recall": 0.1861198738170347,
      "falseReview": 0
    },
    {
      "threshold": 0.7,
      "recall": 0.15772870662460567,
      "falseReview": 0
    },
    {
      "threshold": 0.75,
      "recall": 0.138801261829653,
      "falseReview": 0
    },
    {
      "threshold": 0.8,
      "recall": 0.11041009463722397,
      "falseReview": 0
    },
    {
      "threshold": 0.85,
      "recall": 0.0914826498422713,
      "falseReview": 0
    },
    {
      "threshold": 0.9,
      "recall": 0.050473186119873815,
      "falseReview": 0
    },
    {
      "threshold": 0.95,
      "recall": 0.022082018927444796,
      "falseReview": 0
    }
  ]
};
