# Her, in greys: a gradientmap gives them their colours. All of it is in the numbers of one drawing, whose 0 0 is above her
# and to the left; its middle, by which it is placed, is at 270 470.

def filled(shape, tone):
  path shape:
    anchor origin
    fill tone

# A line of the brush, thin at one end or at both.
def drawn(shape, tone, wide, from = 0%, to = 0%):
  path shape:
    anchor origin
    fill none
    stroke tone wide
    cap round
    join round
    taper from to

# Forehead, nose, lips, chin, neck and shoulders, and up the back of the head.
def profile(tone = white):
  use filled("M 256 18 C 350 20 420 74 450 142 C 460 165 467 184 467 208 C 468 230 467 246 463 262 C 460 272 457 280 459 290 C 463 312 481 336 500 350 C 511 358 521 363 520 372 C 519 381 511 385 503 388 C 495 390 486 392 481 398 C 478 406 479 413 484 419 C 490 422 495 427 494 433 C 493 439 487 441 481 442 C 487 445 491 450 489 458 C 487 467 479 470 474 477 C 470 483 471 490 475 497 C 481 507 484 517 480 529 C 474 546 456 556 434 558 C 408 560 384 561 366 571 C 351 580 345 590 344 606 C 342 642 348 678 362 704 C 376 730 420 747 468 764 C 540 789 592 848 610 1010 L -96 1010 C -90 880 -50 812 20 770 C 74 738 106 716 114 660 C 118 620 108 560 90 500 L 60 200 Z", tone)

# Pulled back from the forehead to the knot.
def hair(tone = white):
  use filled("M 450 142 C 420 74 350 20 256 18 C 176 16 104 48 62 106 C 26 156 10 224 18 296 C 26 374 66 446 94 514 C 102 536 108 556 110 578 C 128 570 140 548 152 522 C 172 480 208 446 252 424 C 284 408 302 392 303 366 C 304 336 320 306 340 286 C 352 268 346 240 360 214 C 376 186 414 160 450 142 Z", tone)

def knot(tone = white):
  use filled("M 40 -30 C 84 -42 128 -16 136 30 C 143 74 116 116 74 124 C 30 132 -16 106 -26 62 C -36 18 -6 -18 40 -30 Z", tone)

# What has come loose.
def loose(tone = white):
  each strand in "M 108 512 C 104 548 92 574 76 592", "M 114 540 C 112 572 106 592 96 608", "M 84 -30 C 98 -54 120 -64 146 -56":
    use drawn(strand, tone, 6px, 0%, 90%)

# The band goes over the skull and down behind it.
def band(tone = white):
  use filled("M 190 300 C 178 210 184 112 206 30 C 209 18 215 11 226 10 L 238 10 C 249 10 256 15 254 28 C 234 112 226 210 236 300 Z", tone)

def cup(w, h, tone = white):
  ellipse w h:
    pos 212px 356px
    rotate -8deg
    fill tone

def light(w, h, x, y, tone, turned = 0deg):
  ellipse w h:
    pos x y
    rotate turned
    fill radial(tone, alpha(tone, 0%))

# What stands in her face whether her eye is open or not: lips, nostril and brow.
def features:
  use filled("M 446 446 C 458 436 472 422 484 418 C 495 422 500 428 497 434 C 496 439 489 441 482 442 C 489 445 496 450 492 460 C 488 468 478 470 470 468 C 460 465 452 456 446 446 Z", #8f8f8f)
  use drawn("M 440 448 C 454 446 468 446 484 442", #3a3a3a, 5px, 60%, 0%)
  use drawn("M 499 385 C 492 377 482 378 477 385", #3a3a3a, 6px, 40%, 50%)
  use drawn("M 478 358 C 465 364 463 380 471 389", #7a7a7a, 5px, 50%, 50%)
  use drawn("M 454 256 C 440 238 410 234 380 252", #3a3a3a, 10px, 30%, 70%)

def head:
  group:
    pos -270px -470px
    group:  #skin
      use profile
      use hair
      use knot
      use loose
      use band
      use cup(150, 196)
    group:
      mask skin
      blur 14px
      rect 1000 1300:
        pos 270px 470px
        fill #a8a8a8
      use light(300, 320, 420px, 250px, #e0e0e0)
      use light(340, 320, 400px, 400px, #ebebeb)
      use light(150, 460, 268px, 650px, #ffffff, -24deg)
      use filled("M 344 600 C 342 642 348 678 362 704 C 376 730 420 747 468 764 C 540 789 592 848 610 1010 L -96 1010 C -90 880 -50 812 20 770 C 60 746 96 724 108 690 C 190 730 280 730 344 660 Z", linear(#9e9e9e, #4d4d4d, 90deg))
      use light(260, 200, 470px, 850px, #999999)
      use light(260, 260, 40px, 870px, #292929)
    # Under the jaw it is cooler, and that is what parts the head from the neck.
    group:
      mask skin
      blur 9px
      use filled("M 440 559 C 400 562 370 566 350 590 C 340 610 322 600 300 584 C 270 562 250 530 244 480 C 268 526 320 556 440 552 Z", #7a7a7a)
    group:
      mask skin
      blur 4px
      use loose(#4d4d4d)
      use hair(linear(#8a8a8a, #3d3d3d, 190deg))
      use knot(radial(#808080, #333333, x=62%, y=40%, r=70%))
    # Strands: from the forehead, from the nape, and around in the knot.
    group:
      mask skin
      blur 1px
      each strand, wide in "M 430 128 C 350 58 220 46 118 80" 5px, "M 406 158 C 330 100 210 82 108 96" 7px, "M 372 200 C 310 150 190 118 100 108" 5px, "M 350 246 C 290 200 170 158 90 116" 7px, "M 318 306 C 250 262 140 206 80 122" 5px, "M 128 540 C 92 440 36 300 58 134" 7px, "M 168 476 C 120 400 60 290 68 130" 5px, "M 98 104 C 40 108 -6 70 6 18" 5px, "M 114 86 C 132 40 96 -8 42 -8" 6px, "M 88 98 C 48 92 24 60 42 28 C 58 4 94 16 96 46" 5px:
        use drawn(strand, alpha(white, 24%), wide, 40%, 50%)
    group:
      mask skin
      use band(#1f1f1f)
      use drawn("M 212 290 C 202 206 208 112 231 24", #575757, 7px, 0%, 20%)
      use cup(150, 196, linear(#0f0f0f, #3d3d3d, 70deg))
      ellipse 98 136:
        rotate -8deg
        fill none
        stroke #6b6b6b 6px
        pos 216px 356px
      ellipse 46 66:
        rotate -8deg
        fill #4d4d4d
        pos 218px 356px
    group:
      mask skin
      use features

# What is left of the headphones when she is black: their lines, in the colour of what is behind her.
def outlines(tone):
  group:
    pos -270px -470px
    use drawn("M 195 290 C 184 210 190 112 212 34", tone, 6px, 0%, 30%)
    use drawn("M 231 290 C 221 210 228 112 249 32", tone, 6px, 0%, 30%)
    use cup(150, 196, tone)
    use cup(138, 184, ink)
    ellipse 98 136:
      rotate -8deg
      fill none
      stroke tone 6px
      pos 216px 356px

# Her eye when it is closed: the edge of the lid, and the lashes on it. No lash is longer than her face is wide there, or it
# would stick out of the black shape that she turns into.
def lid(tone):
  group:
    pos -270px -470px
    use drawn("M 384 302 C 398 318 422 321 441 308", tone, 7px, 40%, 10%)
    each lash in "M 439 309 C 446 312 450 314 456 314", "M 430 315 C 435 320 439 324 446 326", "M 418 318 C 421 324 425 329 431 333":
      use drawn(lash, tone, 6px, 0%, 90%)

# And open.
def eye(tone):
  group:
    pos -270px -470px
    use filled("M 388 310 C 402 292 420 284 435 289 C 441 297 440 307 434 315 C 418 318 402 316 388 310 Z", #ffffff)
    use filled("M 427 285 C 418 291 416 306 424 316 C 429 317 432 316 434 315 C 440 307 441 297 435 289 Z", tone)
    use drawn("M 383 312 C 400 290 420 281 437 287 C 443 289 448 286 452 279", tone, 8px, 45%, 45%)
    use drawn("M 396 287 C 408 275 424 271 440 275", #6b6b6b, 4px, 50%, 50%)

# Her left hand, its palm to us: one finger up, the thumb across the other three. The numbers count from where the finger
# lies on her lips.
def palm(tone = white):
  use filled("M -22 170 C -24 134 -21 104 -23 78 C -24 58 -20 44 -20 22 C -21 0 -22 -12 -20 -26 C -18 -46 -10 -55 1 -55 C 13 -55 20 -45 21 -27 C 22 -12 21 4 21 20 C 21 42 25 54 25 76 C 25 90 25 100 26 110 C 30 97 41 91 53 93 C 66 95 74 104 75 118 C 80 108 90 104 101 107 C 113 110 119 119 119 133 C 125 128 134 127 142 132 C 151 138 154 147 153 160 C 152 192 157 218 150 248 C 142 284 120 310 114 346 C 116 420 134 520 156 770 L 14 770 C 12 600 8 440 2 356 C -6 330 -36 308 -46 272 C -54 236 -42 202 -22 170 Z", tone)

# A finger that is folded down.
def folded(x, top, low, wide, turned, tone):
  group:
    pos x 0px
    rotate turned
    rect wide (low - top) radius (wide * 0.46):
      pos 0px ((low + top) * 0.5px)
      fill tone
      stroke #575757 4px
    use drawn("M -9 0 C -4 4 4 4 9 0", #7a7a7a, 4px, 50%, 50%):
      pos 0px (top * 1px + 46px)

def hand:
  group:  #outline
    use palm
  group:
    mask outline
    blur 10px
    rect 600 1000:
      pos 60px 300px
      fill linear(#e0e0e0, #a8a8a8 30%, #6b6b6b 52%, #404040 80%, 90deg)
    use light(70, 300, 0px, 40px, #ffffff)
    use light(180, 160, 20px, 250px, #c4c4c4)
    use light(120, 500, 150px, 260px, #4d4d4d)
  group:
    mask outline
    use folded(50, 93, 200, 46, -1deg, linear(#c4c4c4, #999999, 90deg))
    use folded(97, 106, 206, 43, -3deg, linear(#a8a8a8, #858585, 90deg))
    use folded(137, 129, 204, 34, -6deg, linear(#8a8a8a, #666666, 90deg))
    use filled("M -30 222 C -14 192 14 178 44 171 C 66 166 90 168 94 184 C 98 202 84 212 64 216 C 42 221 28 232 16 250 C 4 268 -10 280 -30 282 Z", linear(alpha(#c4c4c4, 0%), #cccccc 45%, #dedede, 0deg))
    use drawn("M -34 226 C -16 192 14 178 44 171 C 66 166 90 168 94 184 C 98 202 84 212 64 216 C 42 221 28 232 16 250 C 8 262 2 272 -8 280", #575757, 4px, 25%, 25%)
    use filled("M 66 174 C 76 171 88 173 90 184 C 91 194 84 200 74 203 C 68 204 64 200 63 192 C 62 184 62 176 66 174 Z", #ededed)
    each crease in "M -14 76 C -5 81 6 81 14 76", "M -12 18 C -4 22 5 22 12 18", "M 22 188 C 26 194 27 198 26 204":
      use drawn(crease, #a3a3a3, 4px, 50%, 50%)

# What is in the three inserts, in greys too, for the print.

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
