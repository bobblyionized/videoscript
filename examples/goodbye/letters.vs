# The alphabet: one line, 30 px thick. Each letter is held by the left end of the line it stands on.
let ring = "M 15 -56 L 15 -134 A 41 41 0 0 1 97 -134 L 97 -56 A 41 41 0 0 1 15 -56 Z"
let hoop = "M 97 -190 L 97 20 A 41 41 0 0 1 15 20"
let arch = "M 15 -134 A 41 41 0 0 1 97 -134 L 97 0"
let o = ring
let a = (ring + " M 97 -190 L 97 0")
let d = (ring + " M 97 -304 L 97 0")
let b = (ring + " M 15 -304 L 15 0")
let g = (ring + " " + hoop)
let y = ("M 15 -190 L 15 -56 A 41 41 0 0 0 97 -56 " + hoop)
let n = ("M 15 0 L 15 -190 " + arch)
let h = ("M 15 0 L 15 -304 " + arch)
let e = "M 15 -95 L 97 -95 L 97 -134 A 41 41 0 0 0 15 -134 L 15 -56 A 41 41 0 0 0 97 -56"
let c = "M 97 -126 L 97 -134 A 41 41 0 0 0 15 -134 L 15 -56 A 41 41 0 0 0 97 -56 L 97 -64"
let r = "M 15 0 L 15 -190 M 15 -134 A 41 41 0 0 1 56 -175 L 76 -175"
let f = "M 80 -289 L 71 -289 A 41 41 0 0 0 30 -248 L 30 0 M 0 -175 L 78 -175"
let k = "M 15 0 L 15 -304 M 96 -190 L 22 -88 M 44 -118 L 98 0"

def letter(shape):
  path shape:
    anchor origin
    fill none
    stroke print 30px

# A letter that stands still, and one that hops when the scissors land beside it: the farther off, the later and the less.
def quiet(far):
  opacity 100%

def hops(far):
  pos 0px 0px -> 0px (-15px + far * 4px) ease toss over 5f -> 0px 0px ease fall over 5f at (home + far * 1f)

# The words, each in two parts: what stands left of the gap for a d and a b, and what stands right of it.
# They are counted from the middle of the gap, on the line the letters stand on.
def goo(life = quiet):
  each shape, x in g -490px, o -366px, o -242px:
    group:
      pos x 0px
      group:
        use life(2 - $i)
        use letter(shape)

def ye(life = quiet):
  each shape, x in y 130px, e 254px:
    group:
      pos x 0px
      group:
        use life($i)
        use letter(shape)

def set_left(first, second, third, at1, at2, at3):
  use letter(first):
    pos at1 0px
  use letter(second):
    pos at2 0px
  use letter(third):
    pos at3 0px

def car:
  use set_left(c, a, r, -454px, -330px, -206px)

def oard:
  use letter(o):
    pos 130px 0px
  use letter(a):
    pos 254px 0px
  use letter(r):
    pos 378px 0px
  use letter(d):
    pos 466px 0px

def han:
  use set_left(h, a, n, -490px, -366px, -242px)

def ag:
  use letter(a):
    pos 130px 0px
  use letter(g):
    pos 254px 0px

def fee:
  use set_left(f, e, e, -458px, -366px, -242px)

def ack:
  use letter(a):
    pos 130px 0px
  use letter(c):
    pos 254px 0px
  use letter(k):
    pos 378px 0px
