# goodbye, a pair of scissors that does not exist. The d and the b of its name are the scissors.
# One scene, one ground, and no cut but those they make: their label, the cardboard under it, the handbag inside,
# and the one-star review they get for that.
project "goodbye" 1080x1920 @60
palette print #1b2cc8, deep #0f1980, sun #ffbe2e, lit #ffd463, shade #d98f0c, cream #fff9ec, kraft #ce9c62, flute #b98249, umber #5a3515, steel #c3cbd4, blush #ffd6d1, rose #f3a7a1, wine #7a2b3a, dusk #46231f

# The moments. A click is the frame on which the blades are shut.
mark lean at 14f
mark snap at 30f
mark toss at 31f
mark lands at 47f
mark near at 53f
mark snip at 92f
mark cut1 at 124f
mark off1 at 134f
mark cut2 at 179f
mark off2 at 200f
mark doors at 210f
mark twitch at 217f
mark cut3 at 249f
mark sink at 271f
mark page at 293f
mark press at 364f
mark up at 372f
mark rated at 400f
mark typed at 406f
mark nod at 436f
mark duck at 452f
mark gone at 462f
mark cut4 at 512f
mark home at 542f
mark print_again at 564f

include "letters.vs"
include "scissors.vs"
include "things.vs"

expect text readable
expect contrast >= 4.5
expect margin >= 5%
expect still <= 0.5s
expect fonts <= 1

# How the two sides of the word make room for what stirs between them.
def room_left:
  pos 0px 0px -> -20px 0px ease arriveSoft over 9f at lean
  pos -20px 0px -> 0px 0px ease spring.stiff over 16f at snap-3f
  pos 0px 0px -> -7px 0px ease arrive over 3f -> 0px 0px ease spring.stiff over 20f at lands
  pos 0px 0px -> 0px -8px ease arrive over 2f -> 0px 0px ease fall over 6f at snip

def room_right:
  pos 0px 0px -> 20px 0px ease arriveSoft over 9f at lean
  pos 20px 0px -> 0px 0px ease spring.stiff over 16f at snap-3f
  pos 0px 0px -> 7px 0px ease arrive over 3f -> 0px 0px ease spring.stiff over 20f at lands
  pos 0px 0px -> 0px -8px ease arrive over 2f -> 0px 0px ease fall over 6f at snip

def at_rest:
  opacity 100%

def rises:
  opacity 0% -> 100% ease soft over 8f at page+8f
  pos 0px 90px -> 0px 0px ease arriveSoft over 18f at page+8f

def shadow_gathers:
  opacity 0% -> 100% ease fall over 16f
  scale 60% 100% -> 100% 100% ease fall over 16f

def drops_in:
  pos 0px -1520px -> 0px 0px ease fall over 16f -> 0px -9px ease toss over 3f -> 0px 0px ease fall over 3f

# What stands under the line of the page, counted from the middle of its lower part: first what one can buy ...
def offer:
  text "Cuts anything.":
    size 118px
    weight 700
    color print
    tracking -4px
    anchor 0% 50%
    pos -453px -128px
    in rise 18f ease arriveSoft at page+12f
  panel 440 124 radius 62:
    fill print
    pos -233px 52px
    fill print -> deep over 3f -> print over 12f at press
    scale 100% -> 91% ease arrive over 4f -> 100% ease spring.stiff over 24f at press
    in pop 14f at page+18f
    text "Add to bag":
      size 60px
      weight 600
      color cream
      tracking -1px

# ... and then what somebody writes who has.
def review:
  group:
    pos -169px 8px
    scale 58%
    use fee
    use ack
  # Five stars, of which one is given. The other four know what that means.
  repeat 5:
    star 5 44 20:
      pos (-409px + $i * 104px) 88px
      pos (-409px + $i * 104px) 88px -> (-409px + $i * 104px) (88px - if($i == 0, 0px, 14px - $i * 2px)) ease toss over 4f -> (-409px + $i * 104px) 88px ease fall over 5f at (rated + 1f + $i * 2f)
      fill none
      stroke print 4px
      join round
  star 5 44 20 at rated:
    pos -409px 88px
    fill sun
    stroke print 4px
    join round
    scale 40% -> 100% ease spring(0.5) over 24f
    rotate -30deg -> 0deg ease spring(0.4) over 24f
  text "That was my handbag.":
    size 86px
    weight 600
    color print
    tracking -2px
    anchor 0% 50%
    pos -453px 196px
    type over 20f cursor bar at typed

# Somebody's pointer. Its tip is where it is.
def pointer:
  path "M 0 0 L 0 98 L 23 77 L 39 113 L 60 104 L 44 69 L 74 66 Z":
    anchor origin
    fill print
    stroke cream 7px
    join round
    shadow alpha(dusk, 50%) 12px 5px 9px

# The two halves of the parcel's front. Each hangs at its outer edge, and from the frame on which it is edge on one sees its bare side.
def left_door(moves, bare = never):
  use moves
  panel 494 1040:
    pos 247px 0px
    use front:
      pos 309px 0px
  rect 494 1040:
    pos 247px 0px
    fill linear(#b07e48, #94683a, 0deg)
    use bare

def right_door(moves, bare = never):
  use moves
  panel 618 1040:
    pos -309px 0px
    use front:
      pos -247px 0px
  rect 618 1040:
    pos -309px 0px
    fill linear(#94683a, #c08c52, 0deg)
    use bare

def never:
  opacity 0%

def edge_on:
  opacity 0%
  opacity 100% at 13f

def drifts_left:
  pos -23px 960px -> -29px 960px ease arrive over 30f

def drifts_right:
  pos 1103px 960px -> 1109px 960px ease arrive over 30f

def swings_left:
  pos -29px 960px -> -84px 960px ease soft over 20f
  tilt 0deg 0deg -> 0deg -64deg ease departSoft over 12f -> 0deg -118deg ease arrive over 10f

def swings_right:
  pos 1109px 960px -> 1164px 960px ease soft over 20f
  tilt 0deg 0deg -> 0deg 64deg ease departSoft over 12f -> 0deg 118deg ease arrive over 10f

# A parcel on the floor, shut.
def parcel(comes, dims = at_rest):
  pos 540px 960px
  ellipse 1240 96:
    pos 0px 530px
    fill radial(alpha(wine, 55%), alpha(wine, 0%))
    use dims
  group:
    use comes
    use front

scene goodbye for 578f intent "letters that are the thing they name: each word is whole only once the scissors have cut through it":
  note "a word printed on the label of a parcel. Only its full stop is not ink" at 0f
  note "the d and the b lean apart: two halves of something" at 23f
  note "the full stop lands between them as a screw, and two blades shoot out of the letters" at 51f
  note "it comes off the paper, turns towards us and opens" at 84f
  note "snip: through its own label. The word is whole while they are shut" at cut1
  note "through the parcel under it: car, db, oard" at cut2
  note "the doors open. In the box a handbag, and behind it a sheet of paper" at twitch+11f
  note "through the handbag. Nothing moves" at cut3+4f
  note "one coin falls out, then a key, then the bag falls apart" at sink+10f
  note "the sheet was the shop's page all the time" at page+42f
  note "sold. The word it is part of now: feedback, one star" at rated+14f
  note "it reads what somebody wrote, ducks, and slinks away" at gone+6f
  note "and comes back from the side, to cut the review off along the dashed line" at cut4-6f
  note "the review falls. The next parcel drops in behind the strip that is left" at cut4+13f
  note "the letters drop back into their gap, the screw is a full stop again, and all is print" at home+14f

  bg linear(blush, rose, 90deg)
  zoom 100% -> 102% ease linear over 97f
  zoom 102% -> 88% ease pro over 25f at 97f
  zoom 88% -> 89.6% ease arrive over 2f -> 88% ease soft over 10f at cut1
  zoom 88% -> 89.6% ease arrive over 2f -> 88% ease soft over 10f at cut2
  zoom 88% -> 90% ease arrive over 2f -> 88% ease soft over 12f at cut3
  zoom 88% -> 99.55% ease pro over 44f -> 100% ease linear over 22f at cut4

  # A window somewhere to the left. It lies still on the wall, so that every shadow has a side to fall to.
  path "M 0 0 L 205 33 L 113 295 L -92 262 Z M 230 37 L 435 70 L 343 332 L 138 299 Z M -102 290 L 103 323 L 11 585 L -194 552 Z M 128 327 L 333 360 L 241 622 L 36 589 Z":
    anchor origin
    pos 210px 40px
    fill alpha(white, 38%)
    blur 9px
    zindex -1

  # The box, with what is in it.
  group at cut2 until page+27f:
    pos 540px 960px
    use inside
    rect 1112 1040:
      fill #2a1408
      opacity 78% -> 0% ease soft over 16f at doors
  # A sheet stands behind the bag. It will be the page.
  rect 1120 1060 at cut2 until page:
    pos 540px 992px 170px
    scale 86%
    fill paper(cream, amount=40%)
    opacity 100%
  use far_blade(cut3 - 18f, cut3)
  use handbag at cut2 until cut3:
    pos 540px 1090px
    shadow #2a1408aa 44px 18px 26px
  path "M 0 -700 L 6 0 L -6 0 Z" at cut3-10f until cut3:
    anchor origin
    pos 602px 1440px
    fill #6b3c00
    scale 0% -> 3% ease linear over 1f -> 14% ease linear over 1f -> 25% ease linear over 1f -> 37% ease linear over 1f -> 49% ease linear over 1f -> 62% ease linear over 1f -> 76% ease linear over 1f -> 93% ease linear over 1f -> 100% ease linear over 1f
  group at cut3 until page+24f:
    pos 602px 520px -> 598px 524px ease arrive over 4f
    pos 598px 524px -> 560px 560px ease spring(0.5) over 22f at sink
    pos 560px 560px -> -420px 640px ease pro over 24f at page
    rotate 0.4deg -> 0.7deg ease arrive over 4f
    rotate 0.7deg -> 7deg ease spring(0.5) over 26f at sink
    zindex 2
    panel 700 1000:
      pos -350px 470px
      shadow #2a1408aa 44px 18px 26px
      use handbag:
        pos 288px 100px
  group at cut3 until page+24f:
    pos 602px 520px -> 606px 524px ease arrive over 4f
    pos 606px 524px -> 660px 570px ease spring(0.5) over 24f at sink+2f
    pos 660px 570px -> 1560px 640px ease pro over 24f at page+4f
    rotate -0.4deg -> -0.7deg ease arrive over 4f
    rotate -0.7deg -> -9deg ease spring(0.5) over 26f at sink+2f
    zindex 2
    panel 700 1000:
      pos 350px 470px
      shadow #2a1408aa 44px 18px 26px
      use handbag:
        pos -412px 100px

  # What is in the bag comes out: first one coin, into the silence, then the key to somebody's home.
  group at cut3+14f for 40f:
    zindex 2
    pos 602px 1290px -> 602px 1452px ease fall over 9f -> 616px 1418px ease toss over 5f -> 640px 2140px ease fall over 22f
    tilt 84deg 0deg -> 0deg 0deg ease linear over 9f -> 200deg 30deg ease linear over 27f
    use coin
  group at sink+8f for 40f:
    zindex 2
    pos 660px 1180px -> 700px 1120px ease toss over 6f -> 800px 2160px ease fall over 26f
    rotate 20deg -> 210deg ease linear over 32f
    use key

  # The parcel's front: whole, then two doors.
  use far_blade(cut2 - 23f, cut2)
  use parcel(at_rest) until cut2
  path "M 0 -1040 L 8 0 L -8 0 Z" at cut2-17f until cut2:
    anchor origin
    pos 478px 1480px
    fill #3a2010
    scale 0% -> 1% ease linear over 1f -> 10% ease linear over 1f -> 20% ease linear over 1f
    scale 20% -> 22% ease linear over 3f -> 30% ease linear over 1f -> 38% ease linear over 1f -> 47% ease linear over 1f -> 58% ease linear over 1f -> 73% ease linear over 1f -> 100% ease linear over 1f at cut2-9f
  use left_door(drifts_left) at cut2 until doors
  use right_door(drifts_right) at cut2 until doors

  # The label: whole, then two halves that fly off.
  use far_blade(cut1 - 15f, cut1)
  use label(room_left, room_right) until cut1:
    pos 540px 1000px
    shadow #5a3515aa 16px 4px 9px
  path "M 0 -520 L 5 0 L -5 0 Z" at cut1-7f until cut1:
    anchor origin
    pos 577px 1260px
    fill #7a5228
    scale 0% -> 5% ease linear over 1f -> 21% ease linear over 1f -> 38% ease linear over 1f -> 57% ease linear over 1f -> 79% ease linear over 1f -> 100% ease linear over 1f
  group at cut1 until off1+16f:
    zindex 1
    pos 577px 740px -> 571px 740px ease soft over 10f -> -240px 760px ease fall over 15f
    rotate 0.5deg -> 0deg ease soft over 10f -> -9deg ease fall over 15f
    tilt 0deg 0deg -> 0deg -22deg ease soft over 15f at off1
    panel 660 600:
      pos -330px 260px
      shadow #5a3515aa 16px 4px 9px
      use label(at_rest, at_rest):
        pos 293px 0px
  group at cut1 until off1+16f:
    zindex 1
    pos 577px 740px -> 583px 740px ease soft over 10f -> 1400px 760px ease fall over 15f
    rotate -0.5deg -> 0deg ease soft over 10f -> 9deg ease fall over 15f
    tilt 0deg 0deg -> 0deg 22deg ease soft over 15f at off1
    panel 660 600:
      pos 330px 260px
      shadow #5a3515aa 16px 4px 9px
      use label(at_rest, at_rest):
        pos -367px 0px

  # The page. It comes forward out of the box, and what is above its dashed line stays to the end.
  use far_blade(cut4 - 26f, cut4):
    zindex 1
  rect 1120 1060 at page until cut4:
    pos 540px 992px 170px -> 540px 960px 0px ease pro over 24f
    scale 86% -> 100% ease pro over 24f
    fill cream
    shadow alpha(wine, 0%) 0px 0px 0px -> alpha(wine, 47%) 44px 14px 24px over 24f
    zindex 1
  # All under the line is one sheet. On the click it hangs by its corner for a moment, and falls.
  group at page until cut4+34f:  #lower
    zindex 1
    pos 540px 992px 170px -> 540px 960px 0px ease pro over 24f
    scale 86% -> 100% ease pro over 24f
    group:
      pos -560px -10px
      pos -560px -10px -> -620px 1700px ease fall over 30f at cut4
      rotate 0deg
      rotate 1.2deg -> 26deg ease fall over 30f at cut4
      panel 1120 540:
        pos 560px 270px
        fill paper(cream, amount=40%)
        shadow alpha(wine, 0%) 44px 14px 24px
        shadow alpha(wine, 47%) 44px 14px 24px at cut4
        shadow alpha(wine, 47%) 44px 14px 24px -> alpha(wine, 24%) 80px 40px 70px over 20f at cut4+1f
        group:
          pos 0px 0px -> 0px -540px ease pro over 20f at up
          use offer
          group:
            pos 0px 540px
            use review
  path "M 0 0 L -1120 0 L 0 23.5 Z" at cut4-16f until cut4:
    anchor origin
    zindex 1
    pos 1100px 950px
    fill #f8bdb7
    scale 0% -> 2.2% ease linear over 1f -> 8.8% ease linear over 1f -> 15.5% ease linear over 1f -> 22.2% ease linear over 1f -> 28.8% ease linear over 1f -> 35.2% ease linear over 1f -> 41.2% ease linear over 1f -> 46.9% ease linear over 1f -> 52.1% ease linear over 1f -> 56.8% ease linear over 1f -> 60.8% ease linear over 1f -> 64.2% ease linear over 1f -> 68.7% ease linear over 1f -> 73.8% ease linear over 1f -> 82.5% ease linear over 1f -> 100% ease linear over 1f

  # What is above the line. When the rest is off it is the label of the next parcel.
  rect 1120 520 at cut4:
    zindex 1
    pos 540px 690px
    pos 540px 690px -> 540px 1006px ease fall over 14f -> 540px 1000px ease soft over 6f at home-20f
    fill cream
    shadow alpha(wine, 47%) 44px 14px 24px
    shadow alpha(wine, 47%) 44px 14px 24px -> #5a3515aa 16px 4px 9px over 14f at home-20f
  group at page:
    zindex 1
    pos 540px 992px 170px -> 540px 960px 0px ease pro over 24f
    scale 86% -> 100% ease pro over 24f
    pos 540px 960px 0px -> 540px 1276px 0px ease fall over 14f -> 540px 1270px 0px ease soft over 6f at home-20f
    use label(rises, rises, hops):
      pos 0px -270px

  # The next parcel drops in behind the strip.
  use parcel(drops_in, shadow_gathers) at cut4+2f

  # Crumbs of cardboard.
  repeat 9:
    group at (cut2 - 5f + $i * 1f) for 34f:
      zindex 2
      pos 478px 0px -> (478px + rand(-190px, 190px)) 0px ease linear over 34f
      rect rand(16px, 38px) rand(12px, 22px):
        fill mix(kraft, umber, rand(0%, 45%))
        pos 0px (1440px - $i * 118px) -> 0px (1330px - $i * 118px) ease toss over 9f -> 0px (2020px - $i * 118px) ease fall over 25f
        rotate 0deg -> rand(-420deg, 420deg) ease linear over 34f

  # The scissors. Their shadow says how high above the paper they are.
  group:
    pos 0px 0px
    zindex 3
    shadow alpha(dusk, 0%) 0px 0px 0px -> alpha(dusk, 46%) 20px 12px 20px ease soft over 16f at toss
    shadow alpha(dusk, 46%) 20px 12px 20px -> alpha(dusk, 30%) 64px 50px 92px ease pro over 26f at near
    shadow alpha(dusk, 30%) 64px 50px 92px -> alpha(dusk, 46%) 20px 12px 20px ease pro over 12f at snip+5f
    shadow alpha(dusk, 46%) 20px 12px 20px -> alpha(dusk, 0%) 0px 0px 0px ease soft over 14f at print_again-16f
    use scissors  #scissors
  # Somebody is at the page. They buy, and when the page has rolled on they give the one star.
  group at press-40f until typed+3f:
    zindex 4
    pos 1190px 1610px -> 760px 1330px -> 356px 1290px smooth ease pro over 32f
    pos 356px 1290px -> 138px 1316px ease pro over 9f at rated-10f
    scale 100% -> 82% ease arrive over 3f -> 100% ease spring.stiff over 16f at press-1f
    scale 100% -> 82% ease arrive over 3f -> 100% ease spring.stiff over 12f at rated-2f
    out fade 4f
    use pointer
  # The doors come at us, in front of everything, and are gone past our shoulders.
  use left_door(swings_left, edge_on) at doors until page+27f:
    zindex 4
  use right_door(swings_right, edge_on) at doors until page+27f:
    zindex 4
  # While it is a full stop, the screw is on its own.
  group until lands:
    zindex 5
    pos 974px 0px -> 577px 0px ease linear over 16f at toss
    ellipse 38 38:
      fill sun
      pos 0px 1101px -> 0px 640px ease toss over 9f -> 0px 858px ease fall over 7f at toss
  group at home+6f:
    zindex 5
    pos 577px 0px -> 974px 0px ease linear over 16f
    ellipse 38 38:
      fill sun
      pos 0px 858px -> 0px 640px ease toss over 7f -> 0px 1101px ease fall over 9f
