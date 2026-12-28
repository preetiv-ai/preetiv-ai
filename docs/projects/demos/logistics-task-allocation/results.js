// Written by eval/run.js. Do not edit by hand.
var RESULTS = {
 "seeds": 200,
 "tuning": [
  {
   "patience": 0,
   "busy": [
    36.4,
    85.3
   ],
   "rush": [
    141.5,
    637.1
   ]
  },
  {
   "patience": 0.05,
   "busy": [
    36.5,
    82.9
   ],
   "rush": [
    150.7,
    334.2
   ]
  },
  {
   "patience": 0.1,
   "busy": [
    36.8,
    77.6
   ],
   "rush": [
    156.3,
    310.7
   ]
  },
  {
   "patience": 0.2,
   "busy": [
    37,
    72.1
   ],
   "rush": [
    163.6,
    305.3
   ]
  },
  {
   "patience": 0.4,
   "busy": [
    37.5,
    67.7
   ],
   "rush": [
    172.1,
    316.2
   ]
  },
  {
   "patience": 1,
   "busy": [
    39.6,
    67.8
   ],
   "rush": [
    186,
    339
   ]
  }
 ],
 "loads": {
  "quiet": {
   "rate": 0.2,
   "rows": [
    {
     "id": "random",
     "mean": 32,
     "slow": 51.2,
     "empty": 16.6,
     "vsMatch": [
      6.7,
      0.1
     ],
     "slowVsMatch": [
      10.3,
      0.3
     ],
     "finished": true
    },
    {
     "id": "oldest",
     "mean": 25.7,
     "slow": 41.6,
     "empty": 10.7,
     "vsMatch": [
      0.4,
      0.1
     ],
     "slowVsMatch": [
      0.8,
      0.2
     ],
     "finished": true
    },
    {
     "id": "closest",
     "mean": 25.7,
     "slow": 41.7,
     "empty": 10.7,
     "vsMatch": [
      0.4,
      0.1
     ],
     "slowVsMatch": [
      0.8,
      0.2
     ],
     "finished": true
    },
    {
     "id": "auction",
     "mean": 25.6,
     "slow": 41.5,
     "empty": 10.2,
     "vsMatch": [
      0.3,
      0.1
     ],
     "slowVsMatch": [
      0.7,
      0.3
     ],
     "finished": true
    },
    {
     "id": "match",
     "mean": 25.3,
     "slow": 40.9,
     "empty": 10.3,
     "vsMatch": [
      0,
      0
     ],
     "slowVsMatch": [
      0,
      0
     ],
     "finished": true
    },
    {
     "id": "patient",
     "mean": 25.3,
     "slow": 41,
     "empty": 10.3,
     "vsMatch": [
      0,
      0
     ],
     "slowVsMatch": [
      0.2,
      0.1
     ],
     "finished": true
    }
   ]
  },
  "busy": {
   "rate": 0.4,
   "rows": [
    {
     "id": "random",
     "mean": 87.5,
     "slow": 144.6,
     "empty": 16.1,
     "vsMatch": [
      50.6,
      2.9
     ],
     "slowVsMatch": [
      56.9,
      3.6
     ],
     "finished": true
    },
    {
     "id": "oldest",
     "mean": 76.2,
     "slow": 129.5,
     "empty": 15,
     "vsMatch": [
      39.4,
      2.6
     ],
     "slowVsMatch": [
      41.9,
      3.1
     ],
     "finished": true
    },
    {
     "id": "closest",
     "mean": 40.9,
     "slow": 91.5,
     "empty": 11.6,
     "vsMatch": [
      4,
      0.3
     ],
     "slowVsMatch": [
      3.8,
      1.8
     ],
     "finished": true
    },
    {
     "id": "auction",
     "mean": 38.9,
     "slow": 79.9,
     "empty": 10.9,
     "vsMatch": [
      2.1,
      0.3
     ],
     "slowVsMatch": [
      -7.8,
      1.8
     ],
     "finished": true
    },
    {
     "id": "match",
     "mean": 36.8,
     "slow": 87.7,
     "empty": 10.9,
     "vsMatch": [
      0,
      0
     ],
     "slowVsMatch": [
      0,
      0
     ],
     "finished": true
    },
    {
     "id": "patient",
     "mean": 36.5,
     "slow": 76.2,
     "empty": 10.8,
     "vsMatch": [
      -0.3,
      0.2
     ],
     "slowVsMatch": [
      -11.5,
      2.6
     ],
     "finished": true
    }
   ]
  },
  "rush": {
   "rate": 0.6,
   "rows": [
    {
     "id": "random",
     "mean": 301.2,
     "slow": 550.6,
     "empty": 16.1,
     "vsMatch": [
      158.2,
      2.4
     ],
     "slowVsMatch": [
      -90.1,
      7.3
     ],
     "finished": true
    },
    {
     "id": "oldest",
     "mean": 283.6,
     "slow": 524,
     "empty": 15.4,
     "vsMatch": [
      140.7,
      2.3
     ],
     "slowVsMatch": [
      -116.6,
      7.2
     ],
     "finished": true
    },
    {
     "id": "closest",
     "mean": 147.5,
     "slow": 642.8,
     "empty": 9.9,
     "vsMatch": [
      4.5,
      0.7
     ],
     "slowVsMatch": [
      2.1,
      4.2
     ],
     "finished": true
    },
    {
     "id": "auction",
     "mean": 135.2,
     "slow": 488,
     "empty": 9.7,
     "vsMatch": [
      -7.8,
      0.8
     ],
     "slowVsMatch": [
      -152.7,
      6.7
     ],
     "finished": true
    },
    {
     "id": "match",
     "mean": 143,
     "slow": 640.6,
     "empty": 9.8,
     "vsMatch": [
      0,
      0
     ],
     "slowVsMatch": [
      0,
      0
     ],
     "finished": true
    },
    {
     "id": "patient",
     "mean": 158.1,
     "slow": 312.7,
     "empty": 9.6,
     "vsMatch": [
      15.1,
      1.1
     ],
     "slowVsMatch": [
      -327.9,
      7.8
     ],
     "finished": true
    }
   ]
  }
 },
 "breakdown": [
  {
   "id": "random",
   "mean": 128.7,
   "slow": 210.3,
   "finished": true
  },
  {
   "id": "oldest",
   "mean": 117,
   "slow": 194.8,
   "finished": true
  },
  {
   "id": "closest",
   "mean": 60.8,
   "slow": 205.1,
   "finished": true
  },
  {
   "id": "auction",
   "mean": 58.2,
   "slow": 171.3,
   "finished": true
  },
  {
   "id": "match",
   "mean": 56.2,
   "slow": 204,
   "finished": true
  },
  {
   "id": "patient",
   "mean": 57.3,
   "slow": 129.1,
   "finished": true
  }
 ],
 "jam": [
  {
   "robots": 2,
   "waitFinished": 0.205,
   "waitShare": 60.7,
   "asideFinished": 1
  },
  {
   "robots": 4,
   "waitFinished": 0,
   "waitShare": 31.7,
   "asideFinished": 1
  },
  {
   "robots": 8,
   "waitFinished": 0,
   "waitShare": 13.3,
   "asideFinished": 1
  },
  {
   "robots": 12,
   "waitFinished": 0,
   "waitShare": 7.5,
   "asideFinished": 1
  }
 ],
 "fleet": [
  {
   "robots": 5,
   "aside": 22.1,
   "ghost": 23.2
  },
  {
   "robots": 10,
   "aside": 39.2,
   "ghost": 43.5
  },
  {
   "robots": 15,
   "aside": 54.6,
   "ghost": 63.9
  },
  {
   "robots": 20,
   "aside": 68.5,
   "ghost": 84.5
  },
  {
   "robots": 25,
   "aside": 81.6,
   "ghost": 105.2
  },
  {
   "robots": 30,
   "aside": 92.6,
   "ghost": 125.5
  },
  {
   "robots": 35,
   "aside": 103.2,
   "ghost": 146.4
  },
  {
   "robots": 40,
   "aside": 112.6,
   "ghost": 167
  },
  {
   "robots": 50,
   "aside": 127.3,
   "ghost": 208.5
  },
  {
   "robots": 60,
   "aside": 136.9,
   "ghost": 249.8
  },
  {
   "robots": 70,
   "aside": 142.5,
   "ghost": 291.4
  },
  {
   "robots": 80,
   "aside": 144.5,
   "ghost": 332.8
  },
  {
   "robots": 100,
   "aside": 139.6,
   "ghost": 416.8
  }
 ]
};
if (typeof module !== "undefined") module.exports = RESULTS;
