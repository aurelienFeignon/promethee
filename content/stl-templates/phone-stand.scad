// Prométhée · gabarit « Support de téléphone » (phone-stand), version 1.
// OpenSCAD pur : aucun fichier externe.
// Cible : OpenSCAD 2026.11-RC1, build WebAssembly « web », noyau Manifold.
// Paramètres passés par -D uniquement, après validation Zod (voir README).
// Impression : couché sur le côté, tel quel. Chaque couche dessine le profil
// complet : le support est plus solide que s’il était imprimé debout.
// Toute valeur hors bornes arrête le rendu : rien n’est corrigé en silence.

/* [Support] */

// Inclinaison du téléphone, en degrés : 90 serait tout droit.
tilt_angle = 65; // [55:5:75]

// Épaisseur de ton téléphone avec sa coque, en mm. Mesure-la.
phone_thickness = 12; // [7:0.5:16]

// Largeur du support, en mm. Le support s’imprime couché : c’est aussi la hauteur de l’impression.
stand_width = 70; // [40:5:100]

// Hauteur du rebord avant, au-dessus du fond de la fente, en mm.
lip_height = 10; // [5:1:20]

// Épaisseur des barres du support, en mm.
bar_thickness = 4; // [3:0.5:6]

/* [Hidden] */

backrest_length = 90; // longueur du dossier, en mm
slot_clearance = 1.5; // jeu ajouté dans la fente, en mm
lip_margin = 2;       // le rebord dépasse le coin avant du téléphone d’au moins 2 mm
rear_margin = 15;     // le pied arrière dépasse le haut du dossier de cette distance, en mm
$fn = 48;

// --- Contrôles des bornes physiques (le formulaire les applique aussi) ---

function in_range(v, lo, hi) = is_num(v) && v >= lo && v <= hi;

assert(in_range(tilt_angle, 55, 75), "Inclinaison hors bornes : de 55 à 75 degrés.");
assert(in_range(phone_thickness, 7, 16), "Épaisseur du téléphone hors bornes : de 7 à 16 mm.");
assert(in_range(stand_width, 40, 100), "Largeur hors bornes : de 40 à 100 mm.");
assert(in_range(lip_height, 5, 20), "Rebord hors bornes : de 5 à 20 mm.");
assert(in_range(bar_thickness, 3, 6), "Épaisseur des barres hors bornes : de 3 à 6 mm.");

t = bar_thickness;
a = tilt_angle;

// Le coin avant du bas du téléphone monte à phone_thickness × cos(a) au-dessus du fond de la fente.
// Le rebord doit le dépasser d’au moins 2 mm, sinon le téléphone peut glisser par-dessus.
min_lip_height = phone_thickness * cos(a) + lip_margin;
// Tolérance de 1e-9 pour les arrondis de calcul ; le minimum affiché est arrondi au millimètre supérieur.
assert(lip_height >= min_lip_height - 1e-9,
  str("Rebord trop bas pour ce téléphone à cet angle : mets au moins ",
      ceil(min_lip_height), " mm, ou choisis un angle plus droit."));

// --- Calculs du profil (vue de côté : x vers l’arrière, y vers le haut) ---

// Un téléphone penché prend phone_thickness × sin(a) en largeur au fond de la fente.
slot_gap = phone_thickness * sin(a) + slot_clearance;

// Face avant du dossier, à la hauteur du fond de la fente (y = t).
backrest_front_x = t + slot_gap;

up = [cos(a), sin(a)];     // direction du dossier, vers le haut et l’arrière
back = [sin(a), -cos(a)];  // perpendiculaire, vers l’arrière du dossier

// Axe du dossier, décalé d’une demi-épaisseur derrière sa face avant.
axis_point = [backrest_front_x, t] + (t / 2) * back;
start_shift = (t / 2 - axis_point[1]) / sin(a);
backrest_start = axis_point + start_shift * up;          // à y = t / 2
backrest_end = backrest_start + backrest_length * up;

base_start = [t / 2, t / 2];
base_end = [backrest_end[0] + t / 2 + rear_margin, t / 2];
lip_top = [t / 2, t + lip_height - t / 2];

// --- Géométrie ---

// Barre d’épaisseur t aux bouts arrondis, entre deux points.
module bar(p, q) {
  hull() {
    translate(p) circle(d = t);
    translate(q) circle(d = t);
  }
}

module profile_2d() {
  bar(base_start, base_end);          // semelle posée sur la table
  bar(base_start, lip_top);           // rebord avant
  bar(backrest_start, backrest_end);  // dossier
  bar(backrest_end, base_end);        // jambe arrière
}

// Le profil est extrudé vers le haut : la pièce sort déjà couchée, prête à imprimer.
linear_extrude(height = stand_width) profile_2d();
