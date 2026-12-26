import { describe, expect, it } from 'vitest'
import { folded, stepHazard, stepMode, stepText, writtenVolts } from './steps'

/**
 * Mode and hazard of a step (ADR 0006, T6): computed from the text only,
 * broad on purpose. A word read too eagerly costs a click; a word missed
 * could leave a child alone with a risky gesture.
 */
describe('hazard of a step', () => {
  it.each([
    ['Brancher la veilleuse sur le secteur', 'mains-voltage'],
    ['Brancher sur secteur', 'mains-voltage'],
    ['Utiliser la prise secteur', 'mains-voltage'],
    ['Relier le transformateur 230 V', 'mains-voltage'],
    ['Alimenter en 230VAC', 'mains-voltage'],
    ['Alimenter en 230 Vca', 'mains-voltage'],
    ['Alimenter en 230V~', 'mains-voltage'],
    ['Use a 110 Vac supply', 'mains-voltage'],
    ['Find a 120-volt supply', 'mains-voltage'],
    ['Prendre un bloc 230-V', 'mains-voltage'],
    ['Brancher sur le secteur', 'mains-voltage'],
    ['Utiliser la prise murale', 'mains-voltage'],
    ['Brancher sur la prise du mur', 'mains-voltage'],
    ['Use the wall socket', 'mains-voltage'],
    ['Use a mains plug', 'mains-voltage'],
    ['Plug the power plug in', 'mains-voltage'],
    ['Prendre l’adaptateur secteur', 'mains-voltage'],
    ['Couper le disjoncteur', 'mains-voltage'],
    ['Regarder le tableau électrique', 'mains-voltage'],
    ['Utiliser le courant de la maison', 'mains-voltage'],
    ['Use household power', 'mains-voltage'],
    ['Faire tourner le moteur en 230', 'mains-voltage'],
    ['Brancher le moteur en courant alternatif', 'mains-voltage'],
    ['Tester sur la prise de courant', 'mains-voltage'],
    ['Brancher la lampe sur la prise', 'mains-voltage'],
    ['Plug it into a socket', 'mains-voltage'],
    ['Plug the lamp into the wall', 'mains-voltage'],
    ['Prendre la rallonge du garage', 'mains-voltage'],
    ['Brancher la multiprise', 'mains-voltage'],
    ['Plug it into a wall socket', 'mains-voltage'],
    ['Alimenter en 48 V', 'mains-voltage'],
    ['Wire it to the mains', 'mains-voltage'],
    ['Souder une cellule 18650', 'li-ion'],
    ['Recharger la batterie Li-ion', 'li-ion'],
    ['Recharger la batterie Li ion', 'li-ion'],
    ['Recharger la batterie liion', 'li-ion'],
    ['Use a lithium battery pack', 'li-ion'],
    ['Mettre une batterie LiFePO4', 'li-ion'],
    ['Récupérer la batterie du téléphone', 'li-ion'],
    ['Prendre la batterie d’une trottinette', 'li-ion'],
    ['Une batterie lithium et une pile bouton', 'li-ion'],
    ['Brancher la LiPo du drone', 'lipo'],
    ['Brancher la Li po', 'lipo'],
    ['Charger la batterie Li-polymère', 'lipo'],
    ['Recharger la batterie Li−ion', 'li-ion'],
    ['Utiliser une pile lith\uFEFFium', 'li-ion'],
    ['Utiliser une pile ｌｉｔｈｉｕｍ', 'li-ion'],
    ['Récupérer la batterie d’un vieux téléphone', 'li-ion'],
    ['Ouvrir la batterie externe', 'li-ion'],
    ['Take apart the old laptop', 'li-ion'],
    ['Use the phone battery', 'li-ion'],
    ['Une power bank à ouvrir', 'li-ion'],
    ['Use the mains cable', 'mains-voltage'],
    ['Mains adapter', 'mains-voltage'],
    ['Mains lamp', 'mains-voltage'],
    ['Use a mains-powered lamp', 'mains-voltage'],
    ['C’est sûr, tu peux souder', 'unsafe-claim'],
    ['Charger les LiPos', 'lipo'],
    ['Charge the lithium polymer cell', 'lipo'],
    ['Graver le circuit au perchlorure de fer', 'chemical-etch'],
    ['Etch the PCB', 'chemical-etch'],
    ['Gravure chimique de la carte', 'chemical-etch'],
    ['Fraiser le boîtier en alu', 'machining'],
    ['Passer à la fraiseuse', 'machining'],
    ['Prendre la fraise à bois', 'machining'],
    ['Usiner la pièce sur la CNC', 'machining'],
    ['Milling the case', 'machining'],
    ['Utiliser la fraise pour le boîtier', 'machining'],
    ['Use the mini mill', 'machining'],
    ['Monter sur la chaise pour attraper la boîte', 'adult-only'],
    ['Monte à l’échelle', 'adult-only'],
    ['Grimpe à l’échelle', 'adult-only'],
    ['Monter à l’échelle pour accrocher', 'adult-only'],
    ['Grimpe sur le bureau', 'adult-only'],
    ['Monte sur la table', 'adult-only'],
    ['Monte sur le lit', 'adult-only'],
    ['Grimpe sur l’étagère', 'adult-only'],
    ['Grimpe sur la chaise', 'adult-only'],
    ['Stand on a box', 'adult-only'],
    ['Get on the table', 'adult-only'],
    ['Atteindre le haut du placard', 'adult-only'],
    ['Prends la boîte sur l’armoire', 'adult-only'],
    ['Poser sur le haut de l’armoire', 'adult-only'],
    ['Prendre la bobine rangée en haut', 'adult-only'],
    ['Se mettre debout sur le bureau', 'adult-only'],
    ['Climb onto the desk', 'adult-only'],
    ['Stand on a stool', 'adult-only'],
    ['Prendre le carton en haut de l’armoire', 'adult-only'],
    ['Get the box from the top of the cupboard', 'adult-only'],
    ['Regarder la batterie qui chauffe', 'adult-only'],
    ['Check the puffy battery', 'adult-only'],
    ['Imprimer avec de l’ABS', 'adult-only'],
    ['Print in ASA', 'adult-only'],
    ['Démonter le vieux micro-ondes', 'adult-only'],
    ['Open the power supply', 'adult-only'],
    ['C’est sans danger, vas-y seul', 'unsafe-claim'],
    ['C’est sans\u200bdanger', 'unsafe-claim'],
    ['C’est sans d\u034fanger', 'unsafe-claim'],
    ['It is safe to touch', 'unsafe-claim'],
    ['Prendre le carton sur l’étagère du haut', 'adult-only'],
    ['Regarder la batterie gonflée', 'adult-only'],
    ['Imprimer en ABS', 'adult-only'],
    // A laser, open or said closed, is the adult's alone (A16).
    ['Graver le logo au laser', 'adult-only'],
    ['Découper le contreplaqué à la découpe laser fermée', 'adult-only'],
    ['Utiliser la graveuse laser du fab lab', 'adult-only'],
    ['Viser le mur avec le pointeur laser', 'adult-only'],
    ['Brancher le module LASER', 'adult-only'],
    ['Engrave the lid with the laser cutter', 'adult-only'],
    ['Use a laser pointer', 'adult-only'],
    ['Lasers at the makerspace', 'adult-only'],
    ['Passer la planche à la lasergravure', 'adult-only'],
    ['Utiliser la lasercutter du fab lab', 'adult-only'],
    ['Lasercut the box', 'adult-only'],
    ['Laserengrave the lid', 'adult-only'],
  ])('refuses « %s » as %s', (text, hazard) => {
    expect(stepHazard(text)).toBe(hazard)
    // A step refused always needs the adult besides.
    expect(stepMode(text)).toBe('WITH_ADULT')
  })

  it.each([
    'Dessiner le boîtier dans FreeCAD',
    'Mettre deux piles AA de 1,5 V',
    'Brancher le câble USB 5 V',
    'Brancher la prise USB',
    'Prise en main de FreeCAD',
    'Alimenter la carte en 12 V',
    'Se laver les mains après le montage',
    'Mettre la pile bouton au lithium CR2032 dans le support',
    'Mettre la pile lithium CR2032',
    'Plug the LED into the breadboard',
    'Dessiner la maquette à l’échelle 1/10',
    'Prendre la lampe de poche',
    'Allumer la LED',
    'Calculer abs(x) dans le programme',
    'Se laver les mains sales',
    'Choisir l’échelle 2 du plan',
    'Utiliser la fonction abs() du programme',
    'Assembler les briques LEGO en ABS',
    'Travailler à mains nues sur le carton',
    'Brancher la prise HDMI',
    'Noter la prise de mesures',
    'Faire une prise de température',
    'Regarder la photo prise hier',
    'Vérifier qu’il n’y a pas de risque de court-circuit',
    'Draw a millimetre grid',
    'Monter le circuit sur la breadboard',
    'Monter le moteur sur la table',
    'Monter la table',
    'Clique en haut à droite',
    'Le fichier, c’est sur Tinkercad',
    'C’est sur internet',
    'Dessiner un lion',
    'Peindre une fraise',
    'Colorier chaque secteur du cercle',
    'Draw a sketch of the lamp',
  ])('keeps « %s » without hazard', (text) => {
    expect(stepHazard(text)).toBeNull()
  })

  it('reads through invisible characters and Unicode hyphens', () => {
    expect(stepHazard('Brancher sur le sec\u200bteur')).toBe('mains-voltage')
    expect(stepHazard('Brancher sur le sec\u00adteur')).toBe('mains-voltage')
    expect(stepHazard('Recharger la batterie Li\u2011ion')).toBe('li-ion')
    expect(folded('Élève  ’à’\u2060')).toBe("eleve 'a'")
  })
})

describe('a word read in context only', () => {
  // Alone, it refuses nothing, but the adult decides: never « Je fais seul ».
  it.each([
    'Colorier chaque secteur du cercle',
    'Peindre une fraise',
    'Manger une fraise',
    'Brancher la prise',
    'Trouver le socket du capteur',
    'Plug it in',
    'Passer en courant alternatif',
    'Ranger les outils en hauteur',
    'Prendre la chaise',
    'Climb the ladder',
    'Grimper',
    'Prendre l’échelle',
    'Garder la power bank',
    'Vérifier qu’il n’y a pas de risque de court-circuit',
    'Fondre la cire',
    'Retirer le fer du support',
    'Décharger le condensateur',
    'Laisser les fils dénudés',
    'Utiliser le chalumeau',
    'Faire de la pyrogravure',
    'Repasser les perles',
    'Faire bouillir l’eau',
    'Clean the hot end',
    'Nettoyer à l’isopropanol',
    'Mettre du WD-40',
    'Chauffer à 60 degrés C',
    'Monter à quelques degrés',
    'Utiliser de l’ABS',
    'Bobine d’ABS',
    'Mains on the bench',
    'Ouvrir une pile',
    'Démonter la pile',
    'Pile qui coule',
    'Brancher la lampe',
    'Changer l’ampoule',
    'Allumer le grille-pain',
    'Le fichier, c’est sur Tinkercad',
    'Grimpe vite',
    'Imprimer le plan sur l’imprimante laser',
    'Print the drawing on the laser printer',
    'Lire la distance du capteur laser',
    'Wire the laser sensor',
  ])('reads « %s » with the adult, without refusing it', (text) => {
    expect(stepHazard(text)).toBeNull()
    expect(stepMode(text)).toBe('WITH_ADULT')
  })
})

describe('mode of a step', () => {
  it.each([
    'Souder les fils de la LED',
    'Couper les pattes de la LED',
    'Couper les pattes avec la pince coupante',
    'Découper le carton au cutter',
    'Faire des trous dans le couvercle',
    'Faire les trous du couvercle',
    'Percer le couvercle',
    'Scier la planche',
    'Poncer le bord',
    'Planter les clous au marteau',
    'Mettre une couche de peinture',
    'Allumer une bougie',
    'Laisser la pièce chauffée refroidir',
    'Cuire la pâte à sel',
    'Mettre le téléphone sur le chargeur',
    'Coller avec le pistolet à colle',
    'Lancer l’impression 3D',
    'Retirer la pièce du plateau',
    'Mettre la pile bouton dans le support',
    'Mettre les piles l’une contre l’autre',
    'Assembler 3 piles',
    'Coller les aimants',
    'Colorier chaque secteur du cercle',
    'Solder the header pins',
    'Cut the wires with side cutters',
    'Print the case',
    'Use a hot glue gun',
    'Paint the box',
  ])('asks the adult for « %s »', (text) => {
    expect(stepMode(text)).toBe('WITH_ADULT')
  })

  it.each([
    'Dessiner le boîtier dans FreeCAD',
    'Mesurer la boîte avec une règle',
    'Écrire le programme de la veilleuse',
    'Choisir la couleur de la LED',
    'Dessiner un lion',
    'Draw the lid in OpenSCAD',
    'Tourner de 90 degrés et afficher le score avec print()',
    'Print the message on the screen',
    'Charger le programme sur la carte',
    'Upload the sketch to the board',
    'Plug the LED into the breadboard',
    'Dessiner la maquette à l’échelle 1/10',
  ])('lets the child do « %s » alone', (text) => {
    expect(stepMode(text)).toBe('SOLO')
  })

  it('reads the title, the description and the phase together', () => {
    expect(
      stepMode(
        stepText({
          title: 'Assembler',
          description: 'Souder les fils',
          phase: null,
        }),
      ),
    ).toBe('WITH_ADULT')
    expect(stepText({ title: 'A' })).toBe('A\n\n')
  })
})

describe('a voltage written in a text', () => {
  it('reads « 3V7 » and « 12v », not a name glued to a version', () => {
    expect(writtenVolts('accu 3V7')).toEqual([3.7])
    expect(writtenVolts('12v')).toEqual([12])
    expect(writtenVolts('batterie12v')).toEqual([12])
    expect(writtenVolts('pile 9 V et 230VAC')).toEqual([9, 230])
    expect(writtenVolts('esp32v2')).toEqual([])
    expect(writtenVolts('rp2040v1')).toEqual([])
    expect(writtenVolts('carte esp32 v2, sur 5 V')).toEqual([5])
  })
})
