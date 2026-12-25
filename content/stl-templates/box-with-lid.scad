// Prométhée · gabarit « Boîte avec couvercle à emboîter » (box-with-lid), version 1.
// OpenSCAD pur : aucun fichier externe.
// Cible : OpenSCAD 2026.11-RC1, build WebAssembly « web », noyau Manifold.
// Paramètres passés par -D uniquement, après validation Zod (voir README).
// Impression : les deux pièces côte à côte, telles quelles.
//   - la boîte, ouverture vers le haut ;
//   - le couvercle, à l’envers : dessus sur le plateau, lèvre vers le haut.
// Toute valeur hors bornes arrête le rendu : rien n’est corrigé en silence.

/* [Boîte] */

// Longueur de la place libre dans la boîte, en mm.
inner_length = 60; // [20:1:110]

// Largeur de la place libre dans la boîte, en mm.
inner_width = 40; // [20:1:110]

// Hauteur de la place libre dans la boîte, du fond jusqu’au bas du couvercle fermé, en mm.
inner_height = 25; // [10:1:80]

// Épaisseur des parois, du fond et du dessus du couvercle, en mm.
wall = 2; // [1.6:0.4:3.2]

/* [Couvercle] */

// Jeu : espace laissé de chaque côté entre la lèvre du couvercle et la paroi de la boîte, en mm.
clearance = 0.3; // [0.1:0.1:0.6]

/* [Hidden] */

inner_radius = 3;  // arrondi des coins intérieurs, en mm
lip_height = 6;    // hauteur de la lèvre du couvercle, en mm
part_gap = 10;     // écart entre les deux pièces sur le plateau, en mm
bed_size = 256;    // plateau de la Centauri Carbon 2, en mm
bed_margin = 5;    // marge gardée de chaque côté du plateau, en mm
min_radius = 0.5;
eps = 0.01;
$fn = 48;

// --- Contrôles des bornes physiques (le formulaire les applique aussi) ---

function in_range(v, lo, hi) = is_num(v) && v >= lo && v <= hi;

assert(in_range(inner_length, 20, 110), "Longueur hors bornes : de 20 à 110 mm.");
assert(in_range(inner_width, 20, 110), "Largeur hors bornes : de 20 à 110 mm.");
assert(in_range(inner_height, 10, 80), "Hauteur hors bornes : de 10 à 80 mm.");
assert(in_range(wall, 1.6, 3.2), "Paroi hors bornes : de 1,6 à 3,2 mm.");
assert(in_range(clearance, 0.1, 0.6), "Jeu hors bornes : de 0,1 à 0,6 mm.");

outer_length = inner_length + 2 * wall;
outer_width = inner_width + 2 * wall;
// La lèvre du couvercle descend dans la boîte : on l’ajoute pour garder inner_height libre.
outer_height = inner_height + lip_height + wall;

assert(2 * outer_length + part_gap <= bed_size - 2 * bed_margin,
  "Les deux pièces ne tiennent pas sur le plateau.");

// --- Géométrie ---

// Rectangle aux coins arrondis, centré sur l’origine.
module rounded_rect(l, w, r) {
  offset(r = r) square([l - 2 * r, w - 2 * r], center = true);
}

module outer_shape() {
  rounded_rect(outer_length, outer_width, inner_radius + wall);
}

module box() {
  difference() {
    linear_extrude(height = outer_height) outer_shape();
    translate([0, 0, wall])
      linear_extrude(height = inner_height + lip_height + 1)
        rounded_rect(inner_length, inner_width, inner_radius);
  }
}

// Le couvercle est modélisé dans sa position d’impression : dessus en bas.
module lid() {
  linear_extrude(height = wall) outer_shape();
  translate([0, 0, wall - eps])
    linear_extrude(height = lip_height + eps)
      difference() {
        // Bord extérieur de la lèvre : l’intérieur de la boîte, moins le jeu de chaque côté.
        rounded_rect(inner_length - 2 * clearance, inner_width - 2 * clearance,
          max(inner_radius - clearance, min_radius));
        rounded_rect(inner_length - 2 * (clearance + wall), inner_width - 2 * (clearance + wall),
          max(inner_radius - clearance - wall, min_radius));
      }
}

box();
translate([outer_length + part_gap, 0, 0]) lid();
