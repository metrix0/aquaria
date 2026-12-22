"""Original exploration score: eight arrangements in a shared D/A modal palette.

Each chord is a bass note followed by an open, ordered voicing. Melody rows
are hand-written bars (note:duration in beats, '-' is a rest). The renderer
performs the notes using recorded instruments, with deterministic expression.
"""
from dataclasses import dataclass, field

CHORDS = {
    "D": "D2 D3 A3 F#4 A4 E5",
    "D/F#": "F#2 D3 A3 D4 F#4 A4",
    "G": "G2 G3 D4 B4 A4 E5",
    "G/D": "D2 G3 B3 D4 A4 B4",
    "A": "A2 A3 E4 C#4 B4 E5",
    "Asus": "A2 A3 E4 D4 B4 E5",
    "Bm": "B2 B3 F#4 D4 A4 F#5",
    "Bm/A": "A2 B3 F#4 D4 A4 E5",
    "Em": "E2 E3 B3 G4 D4 B4",
    "Em/G": "G2 E3 B3 G4 D4 E5",
    "F#m": "F#2 F#3 C#4 A4 E4 B4",
    "F#m/D": "D2 F#3 A3 C#4 E4 A4",
    "F#m/C#": "C#2 F#3 C#4 A4 E4 G#4",
    "E": "E2 E3 B3 G#4 B4 F#5",
    "C#sus": "C#2 C#3 G#3 F#4 B4 E5",
    "C#": "C#2 C#3 G#3 F4 B4 C#5",
    "C": "C2 C3 G3 E4 B4 D5",
    "C/G": "G2 C3 G3 E4 D4 B4",
    "Am": "A2 A3 E4 C4 B4 G4",
    "Am/E": "E2 A3 E4 C4 B4 G4",
    "Dm": "D2 D3 A3 F4 C4 E5",
    "Dm/A": "A2 D3 A3 F4 C4 E5",
    "Bb": "Bb2 Bb3 F4 D4 A4 C5",
    "F": "F2 F3 C4 A4 E4 G4",
    "Gm": "G2 G3 D4 Bb4 A4 F4",
    "Ab": "Ab2 Ab3 Eb4 C4 Bb4 G4",
    "Eb": "Eb2 Eb3 Bb3 G4 F4 D5",
    "Dped": "D2 D3 A3 Eb4 A4 C5",
    "Aopen": "A2 A3 E4 D4 B4 G4",
    "Dm6": "D2 D3 A3 F4 B4 E5",
    "G6": "G2 G3 D4 B4 E4 A4",
    "Dadd": "D2 D3 A3 E4 F#4 A4",
    "A/C#": "C#2 A3 E4 C#4 B4 F#4",
    "E/G#": "G#2 E3 B3 E4 G#4 B4",
}

@dataclass
class Score:
    name: str
    bpm: int
    meter: int
    harmony: str
    reverb: float
    decay: float
    notes: list = field(default_factory=list)

    @property
    def chords(self):
        return [CHORDS[c].split() for c in self.harmony.split()]

    @property
    def seconds(self):
        return len(self.chords) * self.meter * 60 / self.bpm

    def n(self, bar, beat, dur, inst, pitch, level, pan=0, style="normal"):
        self.notes.append((bar * self.meter + beat, dur, inst, pitch, level, pan, style))

    def melody(self, inst, rows, level, pan=0, begin=0, style="normal"):
        for offset, row in enumerate(rows.strip().splitlines()):
            beat = 0
            row = row.strip()
            if not row or row == "-":
                continue
            for item in row.split():
                pitch, duration = item.rsplit(":", 1)
                duration = float(duration)
                if pitch != "-":
                    self.n(begin + offset, beat, duration, inst, pitch, level, pan, style)
                beat += duration
            if beat > self.meter + 1e-5:
                raise ValueError((self.name, offset, row, beat))

    def harmony_notes(self, bar, inst, beats, indices, level, pan=0, style="normal"):
        chord = self.chords[bar]
        for (beat, dur), index in zip(beats, indices):
            self.n(bar, beat, dur, inst, chord[index], level, pan, style)


def island():
    s = Score("island", 76, 4,
              "D D/F# G D Bm G Em Asus D A/C# Bm F#m G Em G/D A "
              "Bm G D/F# Asus Em G Dadd Asus", .19, 2.1)
    patterns = [
        ([(0,2),(.75,2),(1.5,1.8),(2.5,1.7),(3.5,1.2)], [0,2,3,4,2]),
        ([(0,2.4),(1,1.7),(2,2),(3,1.4)], [1,3,4,2]),
        ([(0,2.5),(.5,2),(1.5,1.7),(2.75,2)], [0,2,4,5]),
        ([(0,2.4),(1.5,1.8),(2.5,2)], [1,3,2]),
    ]
    for b, c in enumerate(s.chords):
        p = patterns[(b + b//4) % len(patterns)]
        s.harmony_notes(b, "harp", *p, .17 if b < 16 else .15, -.22)
        if b not in (0,3,7,11,15,23):
            s.n(b, .2, 3.4, "cello", c[0], .12, -.12, "soft")
            s.n(b, 1.2, 2.4, "cello", c[2], .065, .38, "soft")
        if 8 <= b < 20 and b % 2 == 0:
            s.n(b, 2.8, 1.2, "vibes", c[5], .08, .38)
    s.melody("flute", """
-:1 F#5:1 A5:.5 E5:.5 D5:1
-:1 E5:.75 F#5:1.25 A5:1
B5:1.5 A5:.5 F#5:1 E5:1
D5:2.75 -:1.25
F#5:1.25 E5:.75 D5:1 B4:1
A4:1 B4:1 D5:1.5 -:.5
G5:1.5 F#5:.5 E5:1 D5:1
C#5:2 E5:.5 -:1.5
-:1.5 A4:.5 D5:1 E5:1
F#5:1.5 E5:.5 C#5:1 A4:1
B4:1 D5:.5 F#5:1.5 E5:1
C#5:2 -:2
-:.5 B4:.5 D5:1 G5:1.5 F#5:.5
E5:1 D5:.5 B4:1.5 -:1
A4:2 D5:1 E5:1
C#5:2 -:2
F#5:1 A5:.5 B5:1.5 A5:1
G5:1.75 E5:.25 D5:1 B4:1
A4:1.5 D5:.5 F#5:1 A5:1
E5:2.75 -:1.25
G5:1 B5:1 A5:1 E5:1
D5:1.5 B4:.5 A4:1 -:1
F#5:1.5 E5:.5 D5:1 A4:1
E5:2 -:2
""", .22, .14)
    s.melody("cello", """
B3:2 A3:2
G3:2 D3:2
F#3:2 A3:2
E3:3 -:1
E3:2 G3:2
D3:1.5 B3:.5 A3:2
D3:2 F#3:2
E3:2 C#3:1 -:1
""", .105, -.39, begin=16, style="soft")
    return s


def island_night():
    s = Score("island-night", 66, 4,
              "Bm Bm/A G D/F# Em G F#m Bm D G Em Asus F#m Bm G/D Em "
              "Bm/A G Dadd Asus", .28, 3.0)
    for b,c in enumerate(s.chords):
        s.n(b,-.12,3.85,"cello",c[0],.11,-.12,"soft")
        if b%4 != 3:
            s.n(b,.35,3.1,"bowed-vibes",c[2],.065,.26,"wash")
        if b%3 != 1:
            s.harmony_notes(b,"harp",[(.5,2.8),(2.25,2.6)],[2,3 if b%2 else 4],.105,-.35)
        if b in (4,5,8,10,14,17):
            s.n(b,2.6,2.5,"glass",c[4],.055,.43,"wash")
    s.melody("vibes", """
-:.75 F#5:1.25 E5:1 B4:1
D5:2.5 -:1.5
-:1 B4:1 A4:.75 G4:1.25
F#4:3.5
-:.5 E5:1 D5:1 B4:1.5
A4:1.5 B4:1.5 -:1
C#5:1.5 E5:.5 F#5:2
D5:3 -:1
A4:1.5 D5:1.5 E5:1
G5:2 F#5:1 E5:1
D5:1.25 B4:.75 A4:2
-:2 C#5:1 E5:1
F#5:1.5 C#5:.5 A4:1 E4:1
B4:2.5 -:1.5
D5:1.25 G5:.75 F#5:2
E5:2 D5:1 -:1
-:1 B4:.75 D5:1.25 F#5:1
A5:1.5 G5:.5 D5:2
F#5:1.25 E5:.75 D5:2
C#5:1.5 A4:.5 E5:1.5 -:.5
""", .17, .08)
    s.melody("bass-recorder", """
-:1 D4:1 F#4:2
E4:1.5 D4:.5 B3:2
G3:1.5 A3:.5 B3:1 D4:1
A3:3 -:1
G3:1 B3:1 E4:2
D4:1.25 B3:.75 A3:1 -:1
C#4:1.5 E4:.5 F#4:2
D4:2.5 -:1.5
""", .1, -.1, begin=8, style="soft")
    return s


def ocean():
    s = Score("ocean", 50, 4,
              "F#m F#m/D A E Bm D F#m/C# C#sus F#m E D Bm "
              "G E F#m/D C#sus", .37, 5.1)
    for b,c in enumerate(s.chords):
        s.n(b,-.25,4.0,"cello",c[0],.13,-.1,"wash")
        if b not in (3,7,11,15):
            s.n(b,.3,3.6,"glass",c[3],.085,.43,"wash")
        s.n(b,.7,3.25,"bowed-vibes",c[2],.10,-.36,"wash")
        if b in (2,5,6,8,10,12,14):
            s.n(b,2.4,1.55,"glass",c[5],.045,.1,"wash")
        if b%2 == 0:
            s.n(b,1.8,3,"harp",c[1],.075,-.28)
    s.melody("vibes", """
-:1 C#5:1.5 E5:1.5
F#5:2 -:2
-:.5 B4:1 E5:2.5
G#4:1.5 B4:1.5 -:1
-:1 F#5:1 D5:2
A4:2.25 E5:1.75
C#5:2 -:2
-:1 G#4:1 B4:2
C#5:1.25 E5:.75 F#5:2
B5:1.5 G#5:.5 F#5:2
E5:3 -:1
D5:1.5 F#5:1.5 B4:1
A4:1 D5:1 G5:2
F#5:1.75 E5:1.25 B4:1
C#5:2.5 -:1.5
B4:1.5 G#4:1.25 -:1.25
""", .17, .15)
    s.melody("bass-recorder", """
F#3:2.5 -:1.5
-:1 A3:2 -:1
E4:2 B3:1 -:1
G#3:2.5 -:1.5
D4:1.5 F#4:1.5 -:1
A3:3 -:1
C#4:2.5 -:1.5
G#3:3 -:1
-:2 A3:1 B3:1
E4:2.5 B3:1.5
A3:2 F#3:2
B3:2 -:2
G3:2 D4:1.5 -:.5
B3:2 G#3:1 -:1
F#3:2 C#4:1 -:1
G#3:2.5 -:1.5
""", .10, .02, style="soft")
    return s


def sailing():
    s = Score("sailing", 144, 6,
              "D D G D/F# Bm G Em Asus D G D A Bm Em G A "
              "G D/F# Em A Bm G C Asus D D/F# G D Bm Em G A", .18, 1.8)
    patterns = [
        ([(0,2.2),(1,1.4),(2,1.25),(3,2.0),(4,1.4),(5,1.25)],[1,2,3,2,4,3]),
        ([(0,3),(1.5,1.6),(3,2.2),(4,1.5),(5,1.25)],[1,3,2,4,5]),
        ([(0,2.1),(1,1.2),(3,2.0),(4.5,1.5)],[1,4,2,3]),
        ([(0,2),(2,1.25),(3,2),(5,1.2)],[1,3,2,4]),
    ]
    for b,c in enumerate(s.chords):
        s.harmony_notes(b,"harp",*patterns[(b+b//4)%4],.145,-.28)
        s.n(b,0,1.25,"pizz",c[0],.18,-.06)
        if b%4 != 3:
            s.n(b,3,1.25,"pizz",c[1],.125,.15)
        if 4 <= b < 28 and b%2 == 0:
            s.n(b,0,2.7,"cello",c[2],.085,.34,"soft")
            s.n(b,3,2.75,"cello",c[3],.07,.34,"soft")
        if b%4 != 3:
            s.n(b,0,.9,"drum","-",.085,-.04)
            s.n(b,3,.7,"rim","-",.06,.33)
        if 8 <= b < 24 and b%2 == 1:
            for t in (1,2,4,5):
                s.n(b,t,.5,"shaker","-",.03,.38)
    s.melody("flute", """
-:1 A4:1 D5:1 F#5:2 E5:1
D5:2 A4:1 F#4:1 A4:2
B4:1 D5:1 G5:2 F#5:1 E5:1
D5:3 A4:2 -:1
B4:1 F#5:1 A5:2 F#5:1 D5:1
G5:1.5 E5:1.5 D5:1 B4:2
E5:2 G5:1 F#5:1 E5:1 D5:1
C#5:2 B4:1 A4:2 -:1
F#5:1 E5:1 D5:1 A5:2 F#5:1
G5:2 E5:1 D5:1 B4:2
A4:1 D5:2 F#5:1 A5:2
E5:3 C#5:2 -:1
B4:1 D5:1 F#5:1 B5:2 A5:1
G5:1 E5:2 B4:1 D5:2
G5:2 F#5:1 E5:1 D5:2
C#5:2.5 A4:2.5 -:1
D5:2 G5:1 B5:2 A5:1
F#5:1.5 E5:1.5 D5:3
B4:2 E5:1 G5:1.5 F#5:1.5
E5:3 C#5:2 -:1
D5:1 F#5:1 A5:1 B5:2 A5:1
G5:1.5 D5:1.5 B4:2 D5:1
E5:2 G5:1 E5:1 D5:2
-:1 C#5:2 E5:2 -:1
A4:1 D5:1 F#5:1 A5:2 F#5:1
D5:2 A4:1 D5:1 F#5:2
G5:1.5 B5:1.5 A5:1 G5:2
F#5:2 E5:1 D5:2 -:1
B4:1 D5:1 F#5:1 E5:1 D5:2
E5:2 B4:1 G4:1 B4:2
D5:2 G5:1 F#5:1 E5:2
C#5:2 E5:1 A4:2 -:1
""", .225, .11)
    return s


def cave():
    s = Score("cave", 58, 4,
              "Dm Dped Dm/A Bb Dm Gm Dped Dm Dm6 Gm Eb Dm/A "
              "Bb Dm6 Gm Dped F Bb Dm/A Dped", .40, 5.3)
    for b,c in enumerate(s.chords):
        if b%4 != 2:
            s.n(b,.2,3.5,"cello",c[0],.105,-.07,"wash")
        if b%3 == 0 or b in (5,10,15,19):
            s.n(b,.65,3.0,"bowed-vibes",c[2],.08,.33,"wash")
        if b in (1,4,8,11,14,17):
            s.n(b,2.1,1.8,"glass",c[3],.085,-.34,"wash")
        if b in (3,7,11,15,19):
            s.n(b,3.2,1.1,"harp",c[2],.09,-.48)
    s.melody("vibes", """
-:1 D5:1.5 A4:1.5
Eb5:1.5 -:2.5
-:2 F5:1.5 -:.5
C5:1.5 A4:2.5
-:1 D5:3
Bb4:1.5 A4:1 -:1.5
-:2 Eb5:1.5
D5:2.75 -:1.25
-:.5 B4:1.5 E5:2
D5:1.5 Bb4:2.5
G5:2 F5:2
A4:3 -:1
-:1 F5:1.5 D5:1.5
B4:1.5 A4:1.5 -:1
G4:2 D5:2
Eb5:2.5 -:1.5
-:.5 C5:1.5 A4:2
F5:2 D5:2
E5:2.5 -:1.5
A4:1.5 Eb5:1 -:1.5
""", .155, .12)
    s.melody("bass-recorder", """
-:1 D4:2.75
A3:3 -:1
-:1 F3:2.5
Bb3:2.5 -:1.5
D4:3 -:1
G3:1.5 Bb3:2.5
Eb4:2 -:2
D4:3 -:1
""", .115, -.2, begin=8, style="soft")
    return s


def underground():
    s = Score("underground", 48, 4,
              "Dped Dm Eb Dm/A Bb Gm Ab Dped Dm6 Gm Eb Aopen "
              "Bb Ab Dm Dped", .34, 4.7)
    for b,c in enumerate(s.chords):
        s.n(b,-.2,4.0,"cello",c[0],.16,-.14,"wash")
        if b%4 in (0,2,3):
            s.n(b,.45,3.3,"cello",c[2],.078,.35,"wash")
        if b in (0,2,4,6,9,11,12,14):
            s.n(b,1.7,2.85,"bowed-vibes",c[3],.085,-.39,"wash")
        if b in (1,3,7,10,13,15):
            s.n(b,.6,3.05,"glass",c[4],.045,.42,"wash")
        if b in (2,6,8,12,14):
            s.n(b,0,2,"drum","-",.11,.05,"soft")
    s.melody("bass-recorder", """
D3:2.5 -:1.5
-:.5 F3:1.5 A3:2
Eb3:1.75 G3:1.25 -:1
D3:3 -:1
F3:2 Bb3:1 -:1
G3:1.5 D4:1.5 Bb3:1
Ab3:2.25 Eb3:1.75
D3:2.5 -:1.5
-:1 D4:2 F4:1
G3:2 D4:2
Eb4:2.5 Bb3:1.5
A3:3 -:1
Bb3:1.5 F3:1.5 D3:1
Ab3:1.5 Eb4:1.5 C4:1
A3:2 F3:2
Eb3:1.75 D3:1.25 -:1
""", .155, .12, style="soft")
    s.melody("vibes", """
-:2 A4:2
F4:2 -:2
-:1 Bb4:2
A4:2 -:2
D5:1.5 F5:2.5
G4:2 -:2
Eb5:1.5 C5:2.5
A4:2 -:2
-:1 B4:2 E5:1
D5:2.75 -:1.25
F5:2 Bb4:2
A4:2 -:2
F5:1 D5:3
Eb5:2.5 C5:1.5
F4:2 A4:2
Eb4:2 -:2
""", .095, .36)
    return s


def jungle():
    s = Score("jungle", 78, 4,
              "Am G6 D Am/E C G6 Dm6 Am C D Am G6 F G6 D Am "
              "Dm6 G6 C D Am/E G6 D Am", .20, 2.05)
    patterns = [
        ([(0,.8),(.5,.8),(1.5,.8),(2.25,.9),(3.25,.8)],[1,3,2,4,3]),
        ([(0,1),(1.25,.9),(2,.8),(2.75,.9),(3.5,.65)],[2,4,1,3,4]),
        ([(0,1.4),(.75,.9),(1.5,.8),(2.5,.9),(3.5,.65)],[1,2,3,2,4]),
        ([(0,1.3),(1.5,.8),(2.75,1.4)],[2,4,3]),
    ]
    for b,c in enumerate(s.chords):
        s.harmony_notes(b,"kalimba",*patterns[(b + b//4)%4],.145,-.30)
        if b%4 != 3:
            s.n(b,0,1.8,"harp",c[0],.165,.08)
            s.n(b,2.1,1.55,"pizz",c[1],.1,.12)
        if b%2 == 1 or 8 <= b < 16:
            s.n(b,.3,.8,"drum","-",.10,-.03)
            s.n(b,2.6,.6,"rim","-",.075,.27)
            if b%4 in (1,2):
                s.n(b,3.4,.4,"rim","-",.045,.27)
        if 4 <= b < 20:
            for t in (.5,1.5,2.75,3.5) if b%2==0 else (.75,1.75,3):
                s.n(b,t,.5,"shaker","-",.037,.44)
        if b in (2,5,8,11,14,17,20,22):
            s.n(b,1.9,.8,"balafon",c[5],.13,.25)
            s.n(b,3,.6,"balafon",c[3],.08,.28)
    s.melody("flute", """
-:.5 E5:.75 G5:.75 A5:1 E5:1
D5:1.25 B4:.75 A4:1 G4:1
F#4:1 A4:.5 D5:1.5 E5:1
C5:1.5 B4:.5 A4:1.5 -:.5
G5:1 E5:1 D5:.5 C5:1.5
B4:1.5 D5:.5 G5:1 F#5:1
E5:1 F5:.5 A5:1.5 G5:1
E5:2.5 -:1.5
G5:1 A5:.5 G5:.5 E5:1 D5:1
F#5:1.5 A5:1 E5:1 -:.5
C5:1 E5:1 G5:1.5 A5:.5
G5:2 D5:1 B4:1
A4:1.25 C5:.75 F5:1 E5:1
D5:1 G5:1 B5:1.5 A5:.5
F#5:1.5 E5:.5 D5:1 A4:1
C5:2 A4:1 -:1
A5:1 G5:.5 F5:.5 E5:1 D5:1
B4:1 D5:1 G5:1.5 F#5:.5
E5:1 G5:1 E5:.5 D5:1.5
F#5:1 A5:1 D6:1 A5:1
E5:2 G5:1 A5:1
B5:1.5 A5:.5 G5:1 D5:1
F#5:1 E5:.5 D5:1.5 A4:1
C5:2 B4:.5 A4:1 -:.5
""", .205, .08)
    return s


def jungle_night():
    s = Score("jungle-night", 60, 4,
              "Am Am/E G6 Dm6 Am C G6 Am Dm6 G6 C Am/E "
              "F Dm6 Am G6 D Am/E G6 Am", .31, 3.7)
    for b,c in enumerate(s.chords):
        if b%4 != 2:
            s.n(b,-.1,3.8,"cello",c[0],.115,-.04,"soft")
        if b%3 == 0 or 8 <= b < 15:
            s.n(b,1.2,2.5,"bowed-vibes",c[2],.065,.33,"wash")
        p = [
            ([(.4,1.2),(1.6,1.4),(3.15,1.2)],[2,3,4]),
            ([(0,1.8),(2.25,1.4)],[1,4]),
            ([(.75,1.4),(2.5,1.1),(3.5,1.0)],[3,2,3]),
            ([(.4,1.7),(2,1.4)],[2,4]),
        ][(b + b//4)%4]
        s.harmony_notes(b,"kalimba",*p,.12,-.32)
        if b in (2,5,7,10,13,17):
            s.n(b,2,.9,"rim","-",.06,.34)
            s.n(b,3.2,.75,"shaker","-",.036,-.37)
        if b in (3,7,11,15,19):
            s.n(b,0,1.5,"drum","-",.055,.1,"soft")
    s.melody("bass-recorder", """
-:1 E4:1 G4:1 A4:1
B3:1.5 C4:.5 E4:2
D4:2 B3:1 G3:1
F3:1.5 A3:1.5 B3:1
-:1 C4:1 A3:2
G3:1 C4:1 E4:2
D4:1.5 G4:1.5 B3:1
A3:3 -:1
D4:1.75 F4:1.25 E4:1
G4:1.5 D4:.5 B3:2
C4:1.5 E4:.5 G4:2
E4:2.5 -:1.5
F4:1.5 E4:.5 C4:2
B3:1.5 A3:.5 F3:2
E3:2 A3:2
G3:2 B3:1 D4:1
F#4:1.5 E4:1.5 D4:1
E4:1 C4:1 A3:2
B3:1.25 D4:.75 G4:2
E4:2 A3:1 -:1
""", .175, .10, style="soft")
    s.melody("vibes", """
A5:1.5 G5:1.5 -:1
E5:2 -:2
D5:1.5 B4:2.5
-:1 A4:2
E5:1.5 G5:1.5 A5:1
G5:2 E5:2
D5:1.5 B4:1.5 -:1
A4:2 -:2
""", .10, .33, begin=12)
    return s


def all_scores():
    return [island(), island_night(), ocean(), sailing(), cave(), underground(), jungle(), jungle_night()]
