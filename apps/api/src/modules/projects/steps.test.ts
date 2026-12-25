import { describe, expect, it } from 'vitest'
import { folded, stepHazard, stepMode, stepText } from './steps'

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
    ['Tester sur la prise de courant', 'mains-voltage'],
    ['Brancher la lampe sur la prise', 'mains-voltage'],
    ['Plug it into a socket', 'mains-voltage'],
    ['Plug the lamp into the wall', 'mains-voltage'],
    ['Plug it in', 'mains-voltage'],
    ['Prendre la rallonge du garage', 'mains-voltage'],
    ['Brancher la multiprise', 'mains-voltage'],
    ['Plug it into a wall socket', 'mains-voltage'],
    ['Alimenter en 48 V', 'mains-voltage'],
    ['Wire it to the mains', 'mains-voltage'],
    ['Passer en courant alternatif', 'mains-voltage'],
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
    ['Monter sur la chaise pour attraper la boîte', 'adult-only'],
    ['Prendre le carton sur l’étagère du haut', 'adult-only'],
    ['Ranger les outils en hauteur', 'adult-only'],
    ['Regarder la batterie gonflée', 'adult-only'],
    ['Imprimer en ABS', 'adult-only'],
    ['Climb the ladder', 'adult-only'],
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
    'Graver le logo au laser',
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
    'Peindre une fraise',
    'Draw the lid in OpenSCAD',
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
