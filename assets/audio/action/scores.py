"""Original action suite. Degrees are zero-based, relative to each modal tonic.

Each line of the melody is an eight-bar phrase; bars are separated by |.
The optional /number is a relative duration and x denotes a rest. Four
contrasting eight-bar movements give each loop its own tension arc.
"""

DORIAN = (0, 2, 3, 5, 7, 9, 10)
MINOR = (0, 2, 3, 5, 7, 8, 10)
PHRYGIAN = (0, 1, 3, 5, 7, 8, 10)
HARMONIC = (0, 2, 3, 5, 7, 8, 11)
MIXOLYDIAN = (0, 2, 4, 5, 7, 9, 10)

SCORES = {
    'default': dict(title='A Blade at the Tide', key=62, scale=DORIAN, bpm=108, meter=4,
        lead=('strings', 'flute', 'clarinet', 'strings'), pulse='cello', color='harp', bass='bass',
        drums=('drum', 'hand', 'shaker'), hits=(0, .125, .375, .5, .75, .875), room=.18,
        chords='0 0 5 6 0 2 3 4  3 6 0 4 5 3 2 4  0 5 5 2 3 2 6 4  0 0 6 3 5 2 4 0',
        melody=(
            '0/2 4 3 2 | 1 2 4/2 | 5/2 4 2 | 3 2 1/2 | 0 2 4 7 | 6/2 4 2 | 3 5 4/2 | 2 1 x/2',
            '5/2 4 3 | 6 5 3/2 | 4 2 1 0 | 1/2 4/2 | 5 7 6 5 | 3/2 2 4 | 2 3 4 2 | 1/3 x',
            '0/3 x | x/2 5 4 | 2/2 3/2 | x/2 2 1 | 3/3 x | 2 0/3 | 6/2 5 3 | 4/3 x',
            '0 2 4/2 | 7 6 4 3 | 5/2 6 7 | 5 4 3/2 | 6 5 3 2 | 4/2 2 3 | 1 2 4 1 | 0/3 x')),
    'ocean': dict(title='Undercurrent', key=64, scale=MINOR, bpm=84, meter=3,
        lead=('clarinet', 'flute', 'bow', 'clarinet'), pulse='marimba', color='harp', bass='bow',
        drums=('hand', 'drum', 'wood'), hits=(0, .25, .5, .75), room=.37,
        chords='0 5 3 0 1 5 6 4  2 3 5 0 6 3 1 4  5 5 0 2 3 1 6 4  0 3 5 2 6 1 4 0',
        melody=(
            '0/2 2 | 5/2 4 | 3 4 6 | 4/2 x | 1 3 2 | 5/2 6 | 4 3 1 | 2/2 x',
            '2 4 7 | 6/2 4 | 5 4 2 | 0/3 | 3/2 4 | 6 7 5 | 3/2 1 | 4/2 x',
            '5/3 | x 5 6 | 4/3 | 2/2 x | 3/3 | 1 2 3 | 6/2 3 | 4/2 x',
            '0 2 5 | 6/2 4 | 7/2 6 | 4 3 2 | 3 4 6 | 5 3 1 | 2 4 1 | 0/2 x')),
    'cave': dict(title='Echoes in the Fissure', key=65, scale=PHRYGIAN, bpm=96, meter=3.5,
        lead=('bassoon', 'clarinet', 'flute', 'bassoon'), pulse='cello', color='glock', bass='bass',
        drums=('wood', 'hand', 'drum'), hits=(0, 2/7, 3/7, 5/7), room=.42,
        chords='0 1 0 6 0 2 1 4  5 1 2 0 6 5 1 4  0 0 5 1 2 6 1 4  0 1 6 2 5 1 4 0',
        melody=(
            '0/2 1 2 x/3 | 1/3 4/2 x/2 | 0 2 1 0/4 | 6/3 x/4 | 0/2 4 5 4/3 | 2/3 1/4 | 1 2 4 1/4 | 4/5 x/2',
            '5/2 6 4/4 | 1 2 4/5 | 2/2 3 5/4 | 4/3 0/4 | 6/2 5 4/4 | 5 4 2 1/4 | 1/3 2/2 1/2 | 4/5 x/2',
            'x/3 0/4 | 1/5 x/2 | 5/2 4/5 | 1/4 x/3 | 2/5 x/2 | 3 2 1/5 | 1/2 0/5 | 4/5 x/2',
            '0 2 1 0/4 | 1/2 4/2 5/3 | 6 5 4/5 | 2/3 0/4 | 5/3 6/2 4/2 | 1 2 1 0/4 | 4/3 1/4 | 0/5 x/2')),
    'underground': dict(title='Stone Below Stone', key=59, scale=HARMONIC, bpm=126, meter=5,
        lead=('horn', 'bow', 'clarinet', 'horn'), pulse='cello', color='bassoon', bass='bass',
        drums=('timp', 'drum', 'wood'), hits=(0, .2, .3, .5, .7, .9), room=.27,
        chords='0 0 5 4 0 6 5 4  2 5 3 4 0 2 1 4  5 3 0 0 1 5 6 4  0 2 5 4 3 1 4 0',
        melody=(
            '0/3 2 4 | 4 5 2/3 | 5/2 4 2/2 | 1/4 x | 0/2 2 4 7 | 6/2 5 4/2 | 5 4 2 3/2 | 4/3 1 x',
            '2/2 4 5/2 | 5/3 6 4 | 3 5 7/3 | 6 4 1/3 | 0/2 2 4/2 | 2 4 7/3 | 1/2 3 2/2 | 4/4 x',
            '5/4 x | 3/2 5/3 | 0/5 | x/3 2/2 | 1/3 3/2 | 5/2 4/3 | 6/5 | 4/4 x',
            '0 2 4 7/2 | 7 6 4/3 | 5/2 4 2/2 | 1 4 6/3 | 5/2 7/3 | 3 2 1/3 | 4 6 4 1/2 | 0/4 x')),
    'jungle': dict(title='Through the Canopy', key=67, scale=DORIAN, bpm=117, meter=4,
        lead=('flute', 'marimba', 'clarinet', 'flute'), pulse='marimba', color='viola', bass='bass',
        drums=('conga', 'shaker', 'wood'), hits=(0, .1875, .375, .5, .6875, .875), room=.12,
        chords='0 3 0 6 0 2 3 4  5 3 6 0 2 5 3 4  0 6 5 2 3 3 1 4  0 3 6 0 5 3 4 0',
        melody=(
            '0 2 4/2 | 3 4 5 3 | 2/2 4 7 | 6 5 3/2 | 4/2 2 0 | 2 3 4 2 | 5 4 3/2 | 1 2 4 x',
            '5 7 6 5 | 3/2 5 4 | 6 5 3 2 | 0/2 4/2 | 2 4 5 7 | 9 7 6 5 | 3 5 4 3 | 4/3 x',
            '0/2 x/2 | 6/3 x | 5 4 2/2 | 2/2 x/2 | 3 4 5 7 | 5/3 x | 1 2 3/2 | 4/3 x',
            '0 2 4 7 | 5 4 3 5 | 6 7 9/2 | 7 6 4 2 | 5 7 6 4 | 3 4 5 3 | 2 4 1 4 | 0/3 x')),
    'sailing': dict(title='Against the Gale', key=62, scale=MIXOLYDIAN, bpm=82, meter=3,
        lead=('horn', 'flute', 'strings', 'horn'), pulse='viola', color='harp', bass='bass',
        drums=('drum', 'snare', 'hand'), hits=(0, 1/6, 1/3, .5, 5/6), room=.19,
        chords='0 0 6 3 0 5 6 4  3 0 5 6 3 2 6 4  5 5 3 0 6 3 2 4  0 6 3 0 5 3 4 0',
        melody=(
            '0 4 7 | 6/2 4 | 5 6 7 | 5/2 3 | 4 2 0 | 5 4 2 | 6/2 7 | 4/2 x',
            '3 5 8 | 7/2 4 | 5/2 6 | 7 6 4 | 3 5 4 | 2 4 7 | 6 5 3 | 4/2 x',
            '5/3 | 6/2 5 | 3/3 | 4/2 2 | 6 7 6 | 5/2 3 | 2/3 | 4/2 x',
            '0 4 7 | 9 7 6 | 5 8 7 | 4 2 0 | 5 7 9 | 8 7 5 | 4 6 4 | 0/2 x')),
    'shipwreck': dict(title='Splintered Keel', key=63, scale=HARMONIC, bpm=107, meter=4,
        lead=('clarinet', 'glock', 'bassoon', 'strings'), pulse='cello', color='glock', bass='bass',
        drums=('wood', 'hand', 'timp'), hits=(0, .125, .375, .625, .75), room=.4,
        chords='0 1 5 4 0 2 5 4  3 5 0 6 2 5 1 4  5 0 1 5 2 3 6 4  0 5 1 4 2 5 4 0',
        melody=(
            '0/2 2 1 | 1 3 2/2 | 5/2 4 2 | 1/3 x | 0 6 4 2 | 2/2 4 3 | 5 7 6 5 | 4/3 x',
            '3 5 4 3 | 5/2 6 4 | 0 2 4 2 | 6/3 x | 2 3 5 7 | 5/2 4 2 | 1 3 2 1 | 4/3 x',
            '5/3 x | 0/3 x | 1/2 3/2 | 5/4 | 2/2 4 5 | 3/4 | 6 5 4 2 | 1/3 x',
            '0 2 1 0 | 5 7 6 4 | 1/2 3 2 | 4 6 4 1 | 2 4 7/2 | 5 4 2 1 | 6 4 1 4 | 0/3 x')),
    'water-temple': dict(title='The Sapphire Trial', key=64, scale=DORIAN, bpm=112, meter=4,
        lead=('flute', 'strings', 'clarinet', 'flute'), pulse='harp', color='glock', bass='bow',
        drums=('timp', 'shaker', 'hand'), hits=(0, .125, .25, .5, .625, .875), room=.34,
        chords='0 5 3 6 0 2 5 4  3 0 6 5 2 3 1 4  5 6 0 0 3 5 1 4  0 3 6 0 5 2 4 0',
        melody=(
            '0 4 2/2 | 5 7 4/2 | 3 5 6 5 | 6/2 4 2 | 0 2 4 7 | 6 4 2/2 | 5/2 3 2 | 4/3 x',
            '3/2 5 7 | 9 7 4/2 | 6 7 9 6 | 5/2 4 2 | 2 4 5 7 | 8 7 5 3 | 1 3 5 4 | 4/3 x',
            '5/4 | 6/2 5 3 | 0/4 | x/2 2/2 | 3/3 5 | 5/4 | 1 3 2/2 | 4/3 x',
            '0 4 2 7 | 8 7 5/2 | 6 7 9 7 | 4 2 0/2 | 5 7 9 6 | 7 5 4 2 | 1 2 4 1 | 0/3 x')),
    'jungle-temple': dict(title='Steps of the Jade Idol', key=61, scale=PHRYGIAN, bpm=92, meter=3.5,
        lead=('bassoon', 'flute', 'horn', 'bassoon'), pulse='viola', color='marimba', bass='bass',
        drums=('wood', 'conga', 'timp'), hits=(0, 1/7, 3/7, 4/7, 6/7), room=.26,
        chords='0 1 2 0 6 1 5 4  2 1 0 5 6 2 1 4  0 5 6 1 2 3 1 4  0 2 1 6 5 1 4 0',
        melody=(
            '0/2 1 4/2 2/2 | 1/3 2 3/3 | 2 4 5 4/4 | 0/4 1/3 | 6/2 5 4/4 | 1 2 4/5 | 5/2 4 2/4 | 4/5 x/2',
            '2 4 5 7/4 | 1/3 2 4/3 | 4/2 2 0/4 | 5/3 6 5/3 | 6 7 5/5 | 2 3 4 2/4 | 1/3 3 2/3 | 4/5 x/2',
            '0/5 x/2 | 5/5 x/2 | 6/3 5/4 | 1/5 x/2 | 2/4 4/3 | 3/3 2/4 | 1/5 x/2 | 4/5 x/2',
            '0 1 4/2 7/3 | 5/3 4 2/3 | 1/2 4/2 2/3 | 6 7 5/5 | 5 6 4 2/4 | 1/2 2 3/4 | 4/2 1 4/4 | 0/5 x/2')),
    'mermaid': dict(title='The Siren’s Spear', key=66, scale=MINOR, bpm=83, meter=3,
        lead=('flute', 'clarinet', 'strings', 'flute'), pulse='harp', color='marimba', bass='bow',
        drums=('hand', 'shaker', 'timp'), hits=(0, 1/6, .5, 2/3, 5/6), room=.35,
        chords='0 2 5 6 0 3 5 4  5 2 6 0 3 5 2 4  0 5 3 6 2 5 1 4  0 2 5 6 3 5 4 0',
        melody=(
            '0 2 6 | 7/2 4 | 5 4 2 | 3/2 1 | 0/2 4 | 3 5 7 | 6 5 2 | 4/2 x',
            '5 7 9 | 7/2 6 | 6 3 4 | 2/2 0 | 3 5 8 | 9 7 5 | 2 4 6 | 4/2 x',
            '0/3 | 5/3 | 3/2 2 | 6/3 | 4 2 0 | 5/3 | 1/2 2 | 4/2 x',
            '0 2 6 | 7 9 7 | 5 7 6 | 3 4 2 | 3 5 8 | 7 5 2 | 4 2 1 | 0/2 x')),
    'boss': dict(title='A Vast Shadow', key=60, scale=HARMONIC, bpm=114, meter=4,
        lead=('horn', 'strings', 'bow', 'horn'), pulse='cello', color='viola', bass='bass',
        drums=('timp', 'drum', 'hand'), hits=(0, .125, .25, .375, .5, .75, .875), room=.25,
        chords='0 0 1 4 0 5 6 4  2 5 0 4 3 5 1 4  5 0 1 5 3 6 1 4  0 2 5 4 1 5 4 0',
        melody=(
            '0/2 4 2 | 0 2 4/2 | 1/2 3 4 | 6 4 1/2 | 0 2 4 7 | 5/2 6 4 | 6 7 4 2 | 4/3 x',
            '2 4 7/2 | 5 7 9 7 | 4/2 2 0 | 6 4 1/2 | 3 5 7 10 | 9 7 5/2 | 1 3 4 2 | 4/3 x',
            '5/4 | 0/3 x | 1/4 | 5/2 4 2 | 3/4 | 6/3 4 | 1 3 2 1 | 4/3 x',
            '0 2 4 7 | 9 7 6 4 | 5 7 9/2 | 6 4 1 4 | 1 3 5 7 | 9 7 5 2 | 4 6 4 1 | 0/3 x')),
}
