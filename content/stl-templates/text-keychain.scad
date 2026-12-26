// Prométhée · gabarit « Porte-clés à texte » (text-keychain), version 1.
// Rendu, contrôlé et téléchargé dans le navigateur seulement (A14 révisée, A15).
// OpenSCAD pur : aucun fichier externe. Police Liberation Sans Bold, fournie
// par Prométhée au build web (qui n’embarque aucune police).
// Cible : OpenSCAD 2026.11-RC1, build WebAssembly « web », noyau Manifold.
// Paramètres passés par -D uniquement, après validation Zod (voir README).
// Impression : telle quelle, plaque à plat sur le plateau, lettres vers le haut.
// Toute valeur hors bornes arrête le rendu : rien n’est corrigé en silence.

/* [Porte-clés] */

// Ton texte : tes initiales ou un pseudo inventé, jamais ton vrai prénom. De 1 à 4 caractères : lettres sans accent, chiffres ou tiret, avec au moins une lettre ou un chiffre.
label = "ABC"; // 4

// Hauteur des lettres majuscules, en mm (environ).
text_size = 10; // [8:1:12]

// Épaisseur de la plaque, en mm.
plate_thickness = 3; // [2:0.2:4]

// Hauteur du relief des lettres au-dessus de la plaque, en mm.
relief_height = 1; // [0.6:0.2:2]

// Diamètre du trou pour l’anneau, en mm.
hole_diameter = 5; // [4:0.5:7]

/* [Hidden] */

max_label_length = 4;
font_name = "Liberation Sans:style=Bold";
margin = 4;      // bord de plaque autour des lettres, en mm
ring_wall = 3;   // matière autour du trou, en mm
hole_gap = 1;    // écart entre le trou et la zone des lettres, en mm
eps = 0.01;      // recouvrement pour souder le relief à la plaque
$fn = 48;        // finesse des arrondis, bornée

// --- Contrôles des bornes physiques (le formulaire les applique aussi) ---

function in_range(v, lo, hi) = is_num(v) && v >= lo && v <= hi;

function is_letter_or_digit(c) =
  let(o = ord(c)) (o >= 48 && o <= 57) || (o >= 65 && o <= 90) || (o >= 97 && o <= 122);

// Lettre ASCII, chiffre ou tiret.
function is_allowed_char(c) = is_letter_or_digit(c) || ord(c) == 45;

// Les opérateurs ternaires évitent d’évaluer len() ou ord() sur une valeur qui n’est pas un texte.
function label_is_valid(s) =
  !is_string(s) ? false
  : (len(s) < 1 || len(s) > max_label_length) ? false
  : len([for (i = [0:1:len(s) - 1]) if (!is_allowed_char(s[i])) i]) == 0
    && len([for (i = [0:1:len(s) - 1]) if (is_letter_or_digit(s[i])) i]) >= 1;

assert(label_is_valid(label),
  "Texte refusé : de 1 à 4 caractères, lettres sans accent, chiffres ou tiret, avec au moins une lettre ou un chiffre.");
assert(in_range(text_size, 8, 12), "Hauteur des lettres hors bornes : de 8 à 12 mm.");
assert(in_range(plate_thickness, 2, 4), "Épaisseur de plaque hors bornes : de 2 à 4 mm.");
assert(in_range(relief_height, 0.6, 2), "Relief hors bornes : de 0,6 à 2 mm.");
assert(in_range(hole_diameter, 4, 7), "Diamètre du trou hors bornes : de 4 à 7 mm.");

// --- Géométrie ---

hole_x = -(margin + hole_gap + hole_diameter / 2);
ear_diameter = hole_diameter + 2 * ring_wall;

module label_2d() {
  text(label, size = text_size, font = font_name, halign = "left", valign = "center");
}

module plate_2d() {
  difference() {
    // La plaque suit la longueur du texte : enveloppe des lettres, plus le bord et l’oreille du trou.
    // L’oreille est un disque plein autour du trou : la paroi autour du trou vaut ring_wall partout.
    hull() {
      offset(r = margin) hull() label_2d();
      translate([hole_x, 0]) circle(d = ear_diameter);
    }
    translate([hole_x, 0]) circle(d = hole_diameter);
  }
}

linear_extrude(height = plate_thickness) plate_2d();

translate([0, 0, plate_thickness - eps])
  linear_extrude(height = relief_height + eps) label_2d();
