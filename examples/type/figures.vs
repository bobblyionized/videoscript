# The figures of the piece. Light is warm and dark is cold: a gradientmap makes heat of them.

def head:
  group:  #skin
    path "M 262 40 C 356 36 430 92 446 178 C 452 212 452 236 447 258 C 445 272 452 284 462 300 C 478 326 503 348 513 366 C 519 380 507 390 487 392 C 475 394 471 400 475 410 C 481 422 481 430 467 436 C 479 442 481 454 471 464 C 463 472 463 480 469 492 C 479 520 466 552 430 560 C 394 566 362 560 340 570 C 326 580 324 606 328 646 C 334 700 384 728 452 752 C 540 782 590 840 604 1010 L -84 1010 C -78 836 -14 776 62 742 C 112 716 130 676 120 616 C 108 566 60 508 36 416 C 6 304 18 184 88 106 C 138 58 196 42 262 40 Z":
      pos -10px 54.9px
    path "M 236 18 C 300 4 372 22 416 62 C 452 92 474 140 470 186 C 468 214 462 232 452 244 C 450 216 436 196 414 184 C 418 212 408 232 392 246 C 388 224 378 210 362 202 C 352 240 338 262 330 292 C 322 322 316 340 296 356 C 262 384 226 424 206 474 C 196 506 188 540 176 566 C 180 592 176 616 168 640 C 156 622 148 606 144 590 C 142 616 134 638 122 654 C 116 632 112 610 108 588 C 96 570 60 508 34 420 C 0 300 12 172 78 92 C 116 48 172 26 236 18 Z":
      pos -27px -136.4px
    path "M 70 -34 C 116 -44 156 -14 160 32 C 164 78 132 116 88 120 C 40 124 4 92 0 48 C -4 8 26 -26 70 -34 Z":
      pos -190px -427.8px
    path "M 210 330 C 196 230 200 110 226 6":
      fill none
      stroke white 50px
      pos -56px -302px
    rect 74 30 radius 13:
      rotate 9deg
      pos -41px -461px
    ellipse 150 196:
      rotate -8deg
      pos -58px -114px
  group:
    mask skin
    blur 16px
    rect 900 1180:
      fill #a8a8a8
      pos 10px 10px
    ellipse 260 260:
      fill radial(#f2f2f2, alpha(#f2f2f2, 0%))
      pos 150px -140px
    ellipse 240 220:
      fill radial(#e6e6e6, alpha(#e6e6e6, 0%))
      pos 122px -20px
    ellipse 220 300:
      fill radial(#ffffff, alpha(#ffffff, 0%))
      pos 30px 150px
    ellipse 90 90:
      fill radial(#737373, alpha(#737373, 0%))
      pos 230px -98px
    path "M 334 640 C 338 700 384 728 452 752 C 540 782 590 840 604 1010 L -84 1010 C -78 836 -14 776 62 742 C 100 722 122 694 122 660 C 190 720 280 712 334 640 Z":
      fill linear(#9e9e9e, #4d4d4d, 90deg)
      pos -10px 355px
    ellipse 260 200:
      fill radial(#999999, alpha(#999999, 0%))
      pos 200px 370px
    ellipse 240 260:
      fill radial(#292929, alpha(#292929, 0%))
      pos -210px 390px
    path "M 70 -34 C 116 -44 156 -14 160 32 C 164 78 132 116 88 120 C 40 124 4 92 0 48 C -4 8 26 -26 70 -34 Z":
      fill radial(#808080, #333333, x=62%, y=40%, r=70%)
      pos -190px -427.8px
    path "M 236 18 C 300 4 372 22 416 62 C 452 92 474 140 470 186 C 468 214 462 232 452 244 C 450 216 436 196 414 184 C 418 212 408 232 392 246 C 388 224 378 210 362 202 C 352 240 338 262 330 292 C 322 322 316 340 296 356 C 262 384 226 424 206 474 C 196 506 188 540 176 566 C 180 592 176 616 168 640 C 156 622 148 606 144 590 C 142 616 134 638 122 654 C 116 632 112 610 108 588 C 96 570 60 508 34 420 C 0 300 12 172 78 92 C 116 48 172 26 236 18 Z":
      fill linear(#7a7a7a, #404040, 200deg)
      pos -27px -136.4px
    ellipse 250 130:
      fill radial(#9e9e9e, alpha(#9e9e9e, 0%))
      pos 70px -360px
    ellipse 200 340:
      fill radial(#2b2b2b, alpha(#2b2b2b, 0%))
      pos -160px -150px
    ellipse 120 30:
      fill radial(#1a1a1a, alpha(#1a1a1a, 0%))
      rotate -30deg
      pos -210px -360px
  group:
    mask skin
    blur 3px
    path "M 210 330 C 196 230 200 110 226 6":
      fill none
      stroke #1f1f1f 44px
      pos -56px -302px
    path "M 210 330 C 196 230 200 110 226 6":
      fill none
      stroke #575757 8px
      pos -56px -302px
    rect 68 25 radius 11:
      rotate 9deg
      fill #333333
      pos -41px -460.5px
    ellipse 148 194:
      rotate -8deg
      fill linear(#0f0f0f, #3d3d3d, 70deg)
      pos -58px -114px
    ellipse 96 134:
      rotate -8deg
      fill none
      stroke #6b6b6b 7px
      pos -52px -114px
    ellipse 44 62:
      rotate -8deg
      fill #4d4d4d
      pos -50px -114px

def hand:
  group:  #palm
    path "M 126 330 L 440 350 C 462 440 446 560 402 640 C 392 680 392 760 400 1010 L 152 1010 C 170 780 172 700 158 650 C 112 560 102 430 126 330 Z":
      pos 11.6px 210px
    path "M 126 372 L 134 92 C 136 28 224 28 226 92 L 232 372 C 200 400 156 400 126 372 Z":
      pos -91px -241.5px
    rect 80 210 radius 40:
      pos -8px -87px
    rect 78 200 radius 39:
      pos 65px -74px
    rect 70 180 radius 35:
      pos 133px -54px
    path "M 122 560 C 96 470 132 424 206 430 L 344 440 C 396 446 396 522 344 526 L 252 530 C 236 590 210 640 172 654 Z":
      pos -21.7px 81.7px
  group:
    mask palm
    blur 7px
    path "M 126 330 L 440 350 C 462 440 446 560 402 640 C 392 680 392 760 400 1010 L 152 1010 C 170 780 172 700 158 650 C 112 560 102 430 126 330 Z":
      fill linear(#9e9e9e, #666666, 90deg)
      pos 11.6px 210px
    ellipse 260 260:
      fill radial(#dbdbdb, alpha(#dbdbdb, 0%))
      pos 20px 180px
    ellipse 180 420:
      fill radial(#999999, alpha(#999999, 0%))
      pos 6px 440px
    path "M 126 372 L 134 92 C 136 28 224 28 226 92 L 232 372 C 200 400 156 400 126 372 Z":
      fill linear(#575757, #ebebeb 45%, #6b6b6b, 0deg)
      pos -91px -241.5px
    ellipse 110 130:
      fill radial(#ffffff, alpha(#ffffff, 0%))
      pos -90px -376px
    rect 80 210 radius 40:
      fill linear(#3d3d3d, #dbdbdb 45%, #575757, 0deg)
      pos -8px -87px
    rect 78 200 radius 39:
      fill linear(#383838, #cccccc 45%, #4d4d4d, 0deg)
      pos 65px -74px
    rect 70 180 radius 35:
      fill linear(#333333, #b3b3b3 45%, #3d3d3d, 0deg)
      pos 133px -54px
    ellipse 96 12:
      fill radial(#575757, alpha(#575757, 0%))
      pos -90px -254px
    ellipse 100 12:
      fill radial(#4d4d4d, alpha(#4d4d4d, 0%))
      pos -91px -142px
    ellipse 78 12:
      fill radial(#333333, alpha(#333333, 0%))
      pos -8px -104px
    ellipse 76 12:
      fill radial(#2e2e2e, alpha(#2e2e2e, 0%))
      pos 65px -94px
    ellipse 68 12:
      fill radial(#292929, alpha(#292929, 0%))
      pos 133px -76px
    path "M 122 560 C 96 470 132 424 206 430 L 344 440 C 396 446 396 522 344 526 L 252 530 C 236 590 210 640 172 654 Z":
      fill linear(#f2f2f2, #b3b3b3 60%, #3d3d3d, 90deg)
      pos -21.7px 81.7px
    ellipse 90 74:
      fill radial(#ffffff, alpha(#ffffff, 0%))
      pos 80px 22px

def brass:
  ellipse 74 70:
    fill none
    stroke #9e9e9e 20px
    pos 0px -206px
  ellipse 84 84:
    fill radial(#f2f2f2, #666666 40%, #141414, x=36%, y=32%, r=80%)
    pos 0px 168px
  path "M -44 -176 C -100 -166 -118 -96 -124 -10 C -130 76 -158 112 -198 142 L 198 142 C 158 112 130 76 124 -10 C 118 -96 100 -166 44 -176 Z":
    fill linear(#292929, #808080 14%, #fafafa 30%, #b8b8b8 42%, #4d4d4d 62%, #1f1f1f 78%, #808080 92%, #333333, 0deg)
    pos 0px -17px
  ellipse 396 58:
    fill linear(#292929, #808080 14%, #fafafa 30%, #b8b8b8 42%, #4d4d4d 62%, #1f1f1f 78%, #808080 92%, #333333, 0deg)
    pos 0px 142px
  ellipse 352 34:
    fill #121212
    pos 0px 148px
  path "M -142 78 C -60 104 60 104 142 78":
    fill none
    stroke #1a1a1a 7px
    pos 0px 87.8px
  path "M -137 66 C -60 92 60 92 137 66":
    fill none
    stroke #e6e6e6 4px
    pos 0px 75.8px

def metronome:
  rect 344 52 radius 10:
    fill linear(#292929, #808080 14%, #fafafa 30%, #b8b8b8 42%, #4d4d4d 62%, #1f1f1f 78%, #808080 92%, #333333, 0deg)
    pos 0px 202px
  path "M -66 -214 L 66 -214 L 154 178 L -154 178 Z":
    fill linear(#b8b8b8, #f2f2f2 22%, #808080 62%, #383838, 0deg)
    pos 0px -18px
  path "M -44 -190 L 44 -190 L 108 118 L -108 118 Z":
    fill linear(#1a1a1a, #4d4d4d, 90deg)
    pos 0px -36px
  rect 28 5:
    fill #d9d9d9
    pos 0px -157.5px
  rect 31.2 5:
    fill #d9d9d9
    pos 0px -121.5px
  rect 34.4 5:
    fill #d9d9d9
    pos 0px -85.5px
  rect 37.6 5:
    fill #d9d9d9
    pos 0px -49.5px
  rect 40.8 5:
    fill #d9d9d9
    pos 0px -13.5px
  rect 44 5:
    fill #d9d9d9
    pos 0px 22.5px
  rect 47.2 5:
    fill #d9d9d9
    pos 0px 58.5px
  ellipse 34 34:
    fill linear(#292929, #808080 14%, #fafafa 30%, #b8b8b8 42%, #4d4d4d 62%, #1f1f1f 78%, #808080 92%, #333333, 0deg)
    pos 126px 60px

def can:
  path "M -118 -150 L -118 150 C -118 196 118 196 118 150 L 118 -150 Z":
    fill linear(#292929, #808080 14%, #fafafa 30%, #b8b8b8 42%, #4d4d4d 62%, #1f1f1f 78%, #808080 92%, #333333, 0deg)
    pos 0px 17.3px
  path "M -118 -84 C -118 -38 118 -38 118 -84":
    fill none
    stroke alpha(black, 60%) 6px
    pos 0px -66.7px
  path "M -118 -76 C -118 -30 118 -30 118 -76":
    fill none
    stroke alpha(white, 55%) 4px
    pos 0px -58.7px
  path "M -118 -48 C -118 -2 118 -2 118 -48":
    fill none
    stroke alpha(black, 60%) 6px
    pos 0px -30.7px
  path "M -118 -40 C -118 6 118 6 118 -40":
    fill none
    stroke alpha(white, 55%) 4px
    pos 0px -22.7px
  path "M -118 -12 C -118 34 118 34 118 -12":
    fill none
    stroke alpha(black, 60%) 6px
    pos 0px 5.3px
  path "M -118 -4 C -118 42 118 42 118 -4":
    fill none
    stroke alpha(white, 55%) 4px
    pos 0px 13.3px
  path "M -118 24 C -118 70 118 70 118 24":
    fill none
    stroke alpha(black, 60%) 6px
    pos 0px 41.3px
  path "M -118 32 C -118 78 118 78 118 32":
    fill none
    stroke alpha(white, 55%) 4px
    pos 0px 49.3px
  path "M -118 60 C -118 106 118 106 118 60":
    fill none
    stroke alpha(black, 60%) 6px
    pos 0px 77.3px
  path "M -118 68 C -118 114 118 114 118 68":
    fill none
    stroke alpha(white, 55%) 4px
    pos 0px 85.3px
  path "M -118 96 C -118 142 118 142 118 96":
    fill none
    stroke alpha(black, 60%) 6px
    pos 0px 113.3px
  path "M -118 104 C -118 150 118 150 118 104":
    fill none
    stroke alpha(white, 55%) 4px
    pos 0px 121.3px
  ellipse 236 74:
    fill linear(#292929, #808080 14%, #fafafa 30%, #b8b8b8 42%, #4d4d4d 62%, #1f1f1f 78%, #808080 92%, #333333, 0deg)
    pos 0px -150px
  ellipse 206 56:
    fill linear(#0a0a0a, #5c5c5c, 0deg)
    pos 0px -148px
