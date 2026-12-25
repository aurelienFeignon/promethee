import { describe, expect, it } from 'vitest'
import { foldedText, stepHazard, stepMode, stepText } from './steps'

/**
 * Mode and hazard of a step (ADR 0006, T6): computed from the text only,
 * broad on purpose. A word read too eagerly costs a click; a word missed
 * could leave a child alone with a risky gesture.
 */
describe('hazard of a step', () => {
  it.each([
    ['Brancher la veilleuse sur le secteur', 'mains-voltage'],
    ['Relier le transformateur 230 V', 'mains-voltage'],
    ['Tester sur la prise de courant', 'mains-voltage'],
    ['Plug it into a wall socket', 'mains-voltage'],
    ['Alimenter en 48 V', 'mains-voltage'],
    ['Wire it to the mains supply', 'mains-voltage'],
    ['Souder une cellule 18650', 'li-ion'],
    ['Recharger la batterie Li-ion', 'li-ion'],
    ['Use a lithium battery pack', 'li-ion'],
    ['Brancher la LiPo du drone', 'lipo'],
    ['Charge the lithium polymer cell', 'lipo'],
    ['Graver le circuit au perchlorure de fer', 'chemical-etch'],
    ['Etch the PCB', 'chemical-etch'],
    ['Gravure chimique de la carte', 'chemical-etch'],
    ['Fraiser le boîtier en alu', 'machining'],
    ['Usiner la pièce sur la CNC', 'machining'],
  ])('refuses « %s » as %s', (text, hazard) => {
    expect(stepHazard(text)).toBe(hazard)
    // A step refused always needs the adult besides.
    expect(stepMode(text)).toBe('WITH_ADULT')
  })

  it.each([
    'Dessiner le boîtier dans FreeCAD',
    'Mettre deux piles AA de 1,5 V',
    'Brancher le câble USB 5 V',
    'Alimenter la carte en 12 V',
    'Se laver les mains après le montage',
    'Mettre la pile bouton au lithium CR2032 dans le support',
    'Draw a sketch of the lamp',
  ])('keeps « %s » without hazard', (text) => {
    expect(stepHazard(text)).toBeNull()
  })
})

describe('mode of a step', () => {
  it.each([
    'Souder les fils de la LED',
    'Couper les pattes avec la pince coupante',
    'Découper le carton au cutter',
    'Percer le couvercle',
    'Coller avec le pistolet à colle',
    'Lancer l’impression 3D',
    'Retirer la pièce du plateau',
    'Mettre la pile bouton dans le support',
    'Coller les aimants',
    'Ranger les outils en hauteur',
    'Solder the header pins',
    'Cut the wires with side cutters',
    'Print the case',
    'Use a hot glue gun',
  ])('asks the adult for « %s »', (text) => {
    expect(stepMode(text)).toBe('WITH_ADULT')
  })

  it.each([
    'Dessiner le boîtier dans FreeCAD',
    'Mesurer la boîte avec une règle',
    'Écrire le programme de la veilleuse',
    'Choisir la couleur de la LED',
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
    expect(foldedText('Élève  ’à’')).toBe("eleve 'a'")
  })
})
