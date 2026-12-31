/**
 * Kit « menu, style et mode d'emploi » de Renaud (SAGA 0.173.0, Stega 7.2.57), appliqué comme norme en 0.28.0 (DV-224,
 * écart E-62 au standard v3.3 et au gabarit 1.3.0). Seul fichier du kit propre à la GMAO :
 *   1. catalogue des écrans du menu (adresse, libellé, icône, groupe « Par thèmes », condition d'accès) ;
 *   2. groupes de la vue « Par thèmes » ;
 *   3. rangement « Par parcours », proposé par Claude et validé par Thierry le 10/12/2026 (DV-224) ;
 *   4. mots voisins de « Trouver un écran », en FR et en NL, sans accents.
 * La condition d'un écran reprend celle du menu d'avant (AppLayout.tsx, 0.27.0) : permission dans l'entité active, module
 * actif (moduleMap.ts, ROUTE_MODULE), administrateur, entité active. Confort d'affichage : le serveur contrôle chaque appel.
 * Le mode d'emploi lit le même catalogue pour dire où trouver chaque écran dans les deux vues (help/ou.ts).
 */
import React from 'react';
import {
  HomeOutlined, BuildOutlined, FundProjectionScreenOutlined, ApartmentOutlined, TeamOutlined, QuestionCircleOutlined, EyeOutlined, BankOutlined, UnorderedListOutlined, SettingOutlined,
  AuditOutlined, FieldTimeOutlined, PlusOutlined, ProfileOutlined, ImportOutlined, QrcodeOutlined, InboxOutlined, AlertOutlined, CheckSquareOutlined, ClusterOutlined,
  ToolOutlined, CalendarOutlined, CarryOutOutlined, ShopOutlined, ScheduleOutlined, ControlOutlined, FileTextOutlined, AppstoreOutlined,
  SendOutlined, FileSearchOutlined, SafetyCertificateOutlined, FormOutlined, ReadOutlined, KeyOutlined, GiftOutlined, SwapOutlined, SafetyOutlined, FileProtectOutlined, DashboardOutlined, FileDoneOutlined,
} from '@ant-design/icons';
import type { Acces } from '../help/types';

export type Lang = 'fr' | 'nl';

/** Un écran du menu : la clé est son adresse. */
export interface Ecran { key: string; labelKey: string; icon: React.ReactNode; theme: string; acces?: Acces }

/** Groupe « Mon espace » (Accueil) : en tête dans les deux vues, affiché sans titre de groupe. */
export const MINE_GROUP_KEY = 'g-mon-espace';
export const HELP_GROUP_KEY = 'g-aide';

/** 2. Groupes de la vue « Par thèmes », dans l'ordre du menu. */
export const THEMES: { key: string; labelKey: string; icon: React.ReactNode }[] = [
  { key: MINE_GROUP_KEY, labelKey: 'menu.groupe.mon_espace', icon: <AppstoreOutlined /> },
  { key: 'g-demandes', labelKey: 'menu.groupe.demandes', icon: <FileTextOutlined /> },
  { key: 'g-reservations', labelKey: 'menu.groupe.reservations', icon: <ShopOutlined /> },
  { key: 'g-service-technique', labelKey: 'menu.groupe.service_technique', icon: <ToolOutlined /> },
  { key: 'g-referentiel', labelKey: 'menu.groupe.referentiel', icon: <ControlOutlined /> },
  { key: 'g-administration', labelKey: 'menu.groupe.administration', icon: <SettingOutlined /> },
  { key: HELP_GROUP_KEY, labelKey: 'menu.groupe.aide', icon: <QuestionCircleOutlined /> },
];

/** 1. Écrans du menu, rangés « Par thèmes » ; l'ordre est celui du menu dans chaque groupe. */
export const ECRANS: Ecran[] = [
  { key: '/', labelKey: 'nav.home', icon: <HomeOutlined />, theme: MINE_GROUP_KEY },
  // Demandes d'intervention (0.5.0) : toute personne qui a un rôle dans l'entité active.
  { key: '/demandes/nouvelle', labelKey: 'nav.demande.nouvelle', icon: <PlusOutlined />, theme: 'g-demandes', acces: { entite: true, module: 'demandes' } },
  { key: '/demandes', labelKey: 'nav.demandes', icon: <ProfileOutlined />, theme: 'g-demandes', acces: { entite: true, module: 'demandes' } },
  // 0.35.0 (étape 27, point 3 ; SUI-10) : le responsable d'un bâtiment désigné sur sa fiche, module « patrimoine ».
  { key: '/mon-batiment', labelKey: 'nav.mon_batiment', icon: <BankOutlined />, theme: 'g-demandes', acces: { batiment: true, module: 'patrimoine' } },
  // 0.16.0 (étape 11) : le chef de service (rôle « Valideur »).
  { key: '/a-valider', labelKey: 'nav.avalider', icon: <CheckSquareOutlined />, theme: 'g-demandes', acces: { permission: 'demandes:valider', module: 'demandes' } },
  { key: '/demandes-entite', labelKey: 'nav.demandes.entite', icon: <InboxOutlined />, theme: 'g-demandes', acces: { permission: 'demandes:entite', module: 'demandes' } },
  // 0.27.0 (étapes 22 et 23) : salles et réservations, module « salles ».
  { key: '/salles', labelKey: 'nav.salles', icon: <ShopOutlined />, theme: 'g-reservations', acces: { entite: true, module: 'salles' } },
  { key: '/reservations', labelKey: 'nav.reservations', icon: <ScheduleOutlined />, theme: 'g-reservations', acces: { entite: true, module: 'salles' } },
  // 0.29.0 (étape 24, point 3 ; SAL-09) : clés et badges, qui gère les salles.
  { key: '/cles', labelKey: 'nav.cles', icon: <KeyOutlined />, theme: 'g-reservations', acces: { permission: 'salles:gerer', module: 'salles' } },
  // 0.30.0 (étape 25 ; MAT-01 à 03) : matériel prêtable et prêts, module « materiel ».
  { key: '/materiel', labelKey: 'nav.materiel', icon: <GiftOutlined />, theme: 'g-reservations', acces: { entite: true, module: 'materiel' } },
  { key: '/prets', labelKey: 'nav.prets', icon: <SwapOutlined />, theme: 'g-reservations', acces: { entite: true, module: 'materiel' } },
  // 0.22.0 (étape 18) : l'ouvrier et le chef d'équipe ; 0.19.0 et 0.21.0 : équipes et planning du service technique.
  { key: '/ma-journee', labelKey: 'nav.journee', icon: <CarryOutOutlined />, theme: 'g-service-technique', acces: { permission: 'interventions:realiser', module: 'demandes' } },
  { key: '/planning', labelKey: 'nav.planning', icon: <CalendarOutlined />, theme: 'g-service-technique', acces: { permission: 'equipes:lire' } },
  { key: '/equipes', labelKey: 'nav.equipes', icon: <ToolOutlined />, theme: 'g-service-technique', acces: { permission: 'equipes:lire' } },
  // 0.36.0 (étapes 28 et 29 ; PRE-01 à PRE-06) : plans préventifs, service technique, module « preventif ».
  { key: '/preventif', labelKey: 'nav.preventif', icon: <SafetyOutlined />, theme: 'g-service-technique', acces: { permission: 'demandes:traiter', module: 'preventif' } },
  { key: '/calendrier-preventif', labelKey: 'nav.calendrier_preventif', icon: <ScheduleOutlined />, theme: 'g-service-technique', acces: { permission: 'demandes:traiter', module: 'preventif' } },
  // 0.37.0 (étape 30, point 2 ; CTL-02) : échéancier des contrôles réglementaires, module « controles ».
  { key: '/controles', labelKey: 'nav.controles', icon: <FileDoneOutlined />, theme: 'g-service-technique', acces: { permission: 'demandes:traiter', module: 'controles' } },
  // 0.37.0 (étape 31, point 4 ; CPT-01 à CPT-04) : compteurs ; l'ouvrier relève, le service gère, module « compteurs ».
  { key: '/compteurs', labelKey: 'nav.compteurs', icon: <DashboardOutlined />, theme: 'g-service-technique', acces: { permission: 'compteurs:relever', module: 'compteurs' } },
  { key: '/patrimoine', labelKey: 'nav.patrimoine', icon: <BankOutlined />, theme: 'g-referentiel', acces: { permission: 'lieux:lire', module: 'patrimoine' } },
  // 0.35.0 (étape 27, point 1 ; REF-05) : équipements en arbre, module « patrimoine ».
  { key: '/equipements', labelKey: 'nav.equipements', icon: <BuildOutlined />, theme: 'g-referentiel', acces: { permission: 'lieux:lire', module: 'patrimoine' } },
  // 0.35.0 (étape 27, point 6 ; PAT-07) : plan pluriannuel d'entretien, pour qui gère les lieux.
  { key: '/plan-pluriannuel', labelKey: 'nav.plan_pluriannuel', icon: <FundProjectionScreenOutlined />, theme: 'g-referentiel', acces: { permission: 'lieux:gerer', module: 'patrimoine' } },
  // 0.37.0 (étape 30, point 1 ; CTL-01) : types de contrôle réglementaire, module « controles ».
  { key: '/types-controle', labelKey: 'nav.types_controle', icon: <FileProtectOutlined />, theme: 'g-referentiel', acces: { permission: 'demandes:traiter', module: 'controles' } },
  // 0.38.0 (étape 32, point 3 ; DEM-13, OUV-11) : étiquettes QR des lieux et des équipements.
  { key: '/etiquettes', labelKey: 'nav.etiquettes', icon: <QrcodeOutlined />, theme: 'g-referentiel', acces: { permission: 'lieux:gerer', module: 'patrimoine' } },
  // 0.38.0 (étape 32 ; IMP-01) : importer une liste depuis Excel ou CSV ; chaque liste garde son propre droit.
  { key: '/imports', labelKey: 'nav.imports', icon: <ImportOutlined />, theme: 'g-referentiel', acces: { ou: [{ admin: true }, { permission: 'imports:utiliser' }] } },
  { key: '/referentiel', labelKey: 'nav.referentiel', icon: <FieldTimeOutlined />, theme: 'g-referentiel', acces: { permission: 'categories:gerer' } },
  { key: '/listes', labelKey: 'nav.listes', icon: <UnorderedListOutlined />, theme: 'g-referentiel', acces: { permission: 'listes:gerer' } },
  { key: '/reglages-entite', labelKey: 'nav.reglages', icon: <ControlOutlined />, theme: 'g-referentiel', acces: { permission: 'parametres:gerer' } },
  { key: '/users', labelKey: 'nav.users', icon: <TeamOutlined />, theme: 'g-administration', acces: { admin: true } },
  { key: '/services', labelKey: 'nav.services', icon: <ClusterOutlined />, theme: 'g-administration', acces: { admin: true } },
  { key: '/entites', labelKey: 'nav.entites', icon: <ApartmentOutlined />, theme: 'g-administration', acces: { admin: true } },
  { key: '/parametres', labelKey: 'nav.parametres', icon: <SettingOutlined />, theme: 'g-administration', acces: { admin: true } },
  { key: '/journal', labelKey: 'nav.journal', icon: <AuditOutlined />, theme: 'g-administration', acces: { admin: true } },
  { key: '/help', labelKey: 'nav.help', icon: <ReadOutlined />, theme: HELP_GROUP_KEY },
  { key: '/tickets', labelKey: 'nav.tickets', icon: <AlertOutlined />, theme: HELP_GROUP_KEY },
  { key: '/accessibility', labelKey: 'nav.accessibility', icon: <EyeOutlined />, theme: HELP_GROUP_KEY },
];

/**
 * 3. Rangement « Par parcours » (DV-224) : chaque écran n'y figure qu'une fois ; « Mon espace » (Accueil) reste en tête et
 * « Aide » en bas ; un écran absent du tableau tombe dans le dernier groupe, pour ne jamais perdre d'écran.
 * « Suivre et piloter » viendra avec les statistiques (étape 36).
 */
export const JOURNEY: { key: string; labelKey: string; icon: React.ReactNode; paths: string[] }[] = [
  { key: 'j-demander', labelKey: 'menu.parcours.demander', icon: <SendOutlined />, paths: ['/demandes/nouvelle', '/demandes', '/mon-batiment'] },
  { key: 'j-reserver', labelKey: 'menu.parcours.reserver', icon: <ShopOutlined />, paths: ['/salles', '/reservations', '/materiel', '/prets', '/cles'] },
  { key: 'j-valider', labelKey: 'menu.parcours.valider', icon: <FileSearchOutlined />, paths: ['/a-valider', '/demandes-entite'] },
  { key: 'j-intervenir', labelKey: 'menu.parcours.intervenir', icon: <CalendarOutlined />, paths: ['/ma-journee', '/planning', '/equipes', '/preventif', '/calendrier-preventif', '/controles', '/compteurs'] },
  { key: 'j-referentiel', labelKey: 'menu.parcours.referentiel', icon: <FormOutlined />, paths: ['/patrimoine', '/equipements', '/plan-pluriannuel', '/types-controle', '/etiquettes', '/imports', '/referentiel', '/listes', '/reglages-entite'] },
  { key: 'j-administration', labelKey: 'menu.parcours.administration', icon: <SafetyCertificateOutlined />, paths: ['/users', '/services', '/entites', '/parametres', '/journal'] },
];

/** 4. Mots voisins de « Trouver un écran » (FR et NL, minuscules, sans accents). */
export const SCREEN_WORDS: Record<string, string> = {
  '/': 'accueil tableau de bord start startpagina',
  '/demandes/nouvelle': 'nouvelle demande intervention panne probleme fiche signaler fuite ampoule nieuwe aanvraag interventie defect probleem',
  '/demandes': 'mes demandes suivi suivre etat fiche mijn aanvragen opvolgen status',
  '/mon-batiment': 'mon batiment responsable de batiment demandes ouvertes interventions prevues concierge mijn gebouw gebouwverantwoordelijke open aanvragen geplande interventies',
  '/a-valider': 'valider accord chef de service validation goedkeuren akkoord diensthoofd',
  '/demandes-entite': 'demandes entite qualifier qualification tri tableau de bord service technique taches affecter export aanvragen entiteit kwalificeren taken toewijzen',
  '/salles': 'salle reunion local reserver creneau disponibilite zaal vergadering reserveren beschikbaarheid',
  '/reservations': 'reservations mes reservations a valider serie reservaties reeks goedkeuren',
  '/cles': 'cles badges cle badge remise retour retard sleutels sleutel uitgifte teruggave',
  '/materiel': 'materiel pret chaises tables tonnelles barrieres podium sono disponibilite hors service materiaal stoelen tafels tent hekken podium geluid beschikbaarheid',
  '/prets': 'prets mes prets emprunter demande de pret accorder arbitrage uitleningen lenen uitleenaanvraag toestaan',
  '/ma-journee': 'ma journee mes taches intervention ouvrier demarrer terminer photos bon mijn dag taken arbeider starten afronden',
  '/planning': 'planning semaine jour agenda absences conge garde tournee affectation week dag afwezigheden verlof wachtdienst',
  '/equipes': 'equipes ouvriers prestataires entreprise competences corps de metier ploegen arbeiders aannemers vaardigheden',
  '/calendrier-preventif': 'calendrier preventif annee mois charge heures entretiens prevus planning annuel kalender preventief jaar maand werklast uren',
  '/preventif': 'preventif maintenance preventive entretien annuel echeance plan liste de controle chaudiere extincteurs suspendre preventief onderhoud jaarlijks vervaldag controlelijst ketel brandblussers',
  '/compteurs': 'compteurs releves index consommation energie electricite gaz mazout eau heures ean graphique meters meterstanden stand opnemen verbruik elektriciteit gas stookolie water draaiuren',
  '/etiquettes': 'etiquettes qr code scanner autocollant imprimer lieu local equipement etiketten qr-code scannen sticker afdrukken plaats lokaal uitrusting',
  '/imports': 'importer import excel csv fichier liste modele charger en masse lieux batiments locaux equipements salles materiel prestataires compteurs releves controles plans preventifs equipes services agents rattachement importeren bestand lijst model inladen plaatsen gebouwen lokalen uitrustingen zalen materiaal aannemers meters meterstanden keuringen ploegen diensten medewerkers',
  '/controles': 'controles reglementaires echeancier organisme agree rapport remarque lever conforme ascenseur extincteurs chaudiere aire de jeux inspection wettelijke keuringen vervaldag verslag opmerking conform lift brandblussers ketel erkend organisme',
  '/types-controle': 'types de controle reglementaire legal loi article frequence electricite ascenseur extincteurs chaudiere aire de jeux legionelle agree conseiller en prevention soorten keuringen wettelijk wet artikel frequentie lift brandblussers ketel speelterrein preventieadviseur',
  '/patrimoine': 'patrimoine lieux batiments sites locaux photos acces cle patrimonium gebouwen lokalen plaatsen',
  '/equipements': 'equipements chaudiere bruleur ascenseur installation technique marque modele numero de serie garantie fournisseur uitrustingen ketel brander lift serienummer waarborg',
  '/plan-pluriannuel': 'plan pluriannuel entretien budget travaux toiture renovation remplacement mise en conformite cout estime annee priorite meerjarenplan onderhoud begroting werken renovatie',
  '/referentiel': 'categories delais priorites horaire jours feries conges fermetures questions etats categorieen termijnen prioriteiten uurrooster feestdagen',
  '/listes': 'listes de valeurs motifs causes types corps de metier competences configurations equipements waardelijsten redenen',
  '/reglages-entite': 'reglages entite numerotation contact telephone urgence rgpd pieces jointes matrice cloture instellingen entiteit nummering',
  '/users': 'utilisateurs roles comptes agents droits gebruikers rollen accounts',
  '/services': 'services valideurs chefs de service suppleant diensten goedkeurders',
  '/entites': 'entites ac cpas administration communale entiteiten ocmw gemeente',
  '/parametres': 'parametres instance modules connexion microsoft courriel email icone tickets parameters instantie',
  '/journal': 'journal audit historique traces qui a fait quoi auditlogboek historiek',
  '/help': 'aide mode d emploi faq questions documents nouveautes contact help handleiding vragen',
  '/tickets': 'tickets signaler bug incident question souhait melden vraag',
  '/accessibility': 'accessibilite declaration toegankelijkheid verklaring',
};

/** Clé d'un groupe tirée de son libellé français (kit) : minuscules, sans accents, tirets. */
export const groupKey = (fr: string) => `g-${fr.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
