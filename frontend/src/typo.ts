/**
 * 0.34.0 (point 3 ; défaut mineur de la recette de la 0.33.1) : espaces insécables de la typographie française, posés à
 * l'affichage d'un texte venu du serveur (notes de version). Sans eux, le navigateur pouvait couper la ligne juste après
 * « ou juste avant », laissant un guillemet seul en bout ou en début de ligne. Les textes livrés gardent des espaces
 * ordinaires (faciles à écrire et à relire) ; l'affichage les remplace par une espace insécable (U+00A0) après « et
 * avant », et par une espace fine insécable (U+202F) avant ; ? et !.
 */
export function insecables(texte: string): string {
  return String(texte ?? '')
    .replace(/« +/g, '« ')
    .replace(/ +»/g, ' »')
    .replace(/ +([;?!])/g, ' $1')
    .replace(/ +:/g, ' :');
}
