project "mini" 1080x1920 @30
palette ink #0d0d0e, paper #f4f1ea, signal #ff5b2e
image still = "media/still.png"
music "media/click_120bpm.wav" gain -6db
bg paper

scene one for 2s intent "a square slides in":
  rect 300 300:  #sq
    fill signal
    pos 20% 50% -> 50% 50% ease arrive over 20f

scene two for 2s intent "the picture and a title":
  image still:
    size 960px 540px
  text "MINI":
    font "Anton"
    size 10%
    color ink
    pos 50% 75%

scene three for 2s intent "a slow push":
  ellipse 400 400:  #dot
    fill ink
  zoom 100% -> 120% ease soft
