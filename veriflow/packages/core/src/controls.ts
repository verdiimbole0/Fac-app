// Bibliothèque de contrôles VERIFLOW — version 1.0.0 (2026-12-01).
// Socle commun + bibliothèques « ASBL / ONG / projets » et « Entreprises ».
// Références : COSO 2013 (5 composantes), ISA 315 (révisée 2019) pour l'approche par les risques,
// SYCEBNL / SYSCOHADA pour la comptabilité OHADA. Les règles propres à un bailleur sont ajoutées
// par configuration (contrôles personnalisés), jamais par défaut.
import type { CosoComponent, Severity, TestType } from './types';

export const CONTROL_LIBRARY_VERSION = '1.0.0';
export const CONTROL_LIBRARY_DATE = '2026-12-01';

export type Library = 'commun' | 'asbl' | 'entreprise';

export interface Question {
  id: string;
  text: string;          // question en langage simple
  help: string;          // ce qui est recherché
  documents: string[];   // documents à demander
}

export interface ControlDef {
  code: string;
  version: string;
  library: Library;
  domain: string;
  objective: string;
  risk: string;
  activity: string;          // activité de contrôle attendue
  owner: string;             // responsable théorique
  frequency: string;
  evidence: string[];        // preuves attendues
  testMethod: TestType[];
  criteria: string;          // critères d'évaluation
  rule?: string[];           // règles automatiques liées
  riskLevel: Severity;
  coso: CosoComponent;
  source: string;
  effectiveDate: string;
  questions: Question[];
}

export const DOMAINS_COMMUN = [
  'Gouvernance, environnement de contrôle et éthique',
  'Cartographie des risques et prévention de la fraude',
  'Délégations, pouvoirs et niveaux d\'autorisation',
  'Séparation des tâches',
  'Trésorerie, banques et caisse',
  'Achats, fournisseurs, contrats et engagements',
  'Comptabilité, clôture et information financière',
  'Ressources humaines et paie',
  'Immobilisations et inventaires',
  'Gestion documentaire et piste d\'audit',
  'Systèmes d\'information, habilitations et sauvegardes',
  'Conformité, suivi des recommandations et contrôle permanent',
] as const;

type Raw = [code: string, domain: string, coso: CosoComponent, objective: string, risk: string, activity: string,
  owner: string, frequency: string, evidence: string[], test: TestType[], criteria: string, level: Severity,
  questions: [text: string, help: string, docs: string[]][], rule?: string[]];

const SRC: Record<Library, string> = {
  commun: 'COSO 2013 ; ISA 315 (révisée 2019) ; bonnes pratiques de contrôle interne',
  asbl: 'COSO 2013 ; SYCEBNL (OHADA) ; exigences usuelles des conventions de financement (à paramétrer par bailleur)',
  entreprise: 'COSO 2013 ; SYSCOHADA révisé / IFRS selon le référentiel confirmé ; ISA 315',
};

function build(library: Library, rows: Raw[]): ControlDef[] {
  return rows.map(([code, domain, coso, objective, risk, activity, owner, frequency, evidence, test, criteria, level, qs, rule]) => ({
    code, version: CONTROL_LIBRARY_VERSION, library, domain, objective, risk, activity, owner, frequency, evidence,
    testMethod: test, criteria, rule, riskLevel: level, coso, source: SRC[library], effectiveDate: CONTROL_LIBRARY_DATE,
    questions: qs.map(([text, help, documents], i) => ({ id: `${code}-Q${i + 1}`, text, help, documents })),
  }));
}

const D = DOMAINS_COMMUN;

const COMMUN: Raw[] = [
  ['GOV-01', D[0], 'environnement', 'Disposer d\'un organe de gouvernance qui supervise effectivement la gestion.', 'Décisions non contrôlées, abus de pouvoir de la direction.',
    'Réunions régulières de l\'organe de gouvernance avec procès-verbaux signés et suivi des décisions.', 'Président / Conseil', 'Trimestrielle',
    ['Statuts', 'PV des réunions', 'Liste des membres'], ['inspection', 'entretien'], 'PV signés pour chaque réunion prévue par les statuts sur la période.', 'elevee',
    [['L\'organe de gouvernance (CA, AG, conseil) s\'est-il réuni comme prévu par les statuts ?', 'On vérifie que la surveillance de la direction existe réellement.', ['Statuts', 'PV de réunions de la période']],
     ['Les décisions importantes (budget, comptes, recrutements clés) sont-elles approuvées et tracées ?', 'Les PV doivent mentionner les approbations.', ['PV', 'Résolutions']]]],
  ['GOV-02', D[0], 'environnement', 'Promouvoir l\'intégrité et prévenir les conflits d\'intérêts.', 'Conflits d\'intérêts non déclarés, favoritisme.',
    'Code de conduite signé et déclarations annuelles de conflits d\'intérêts.', 'Direction / RH', 'Annuelle',
    ['Code de conduite', 'Déclarations signées'], ['inspection', 'entretien'], 'Déclaration signée pour chaque membre du personnel clé.', 'moderee',
    [['Existe-t-il un code de conduite communiqué et signé par le personnel ?', 'Le personnel doit connaître les règles d\'éthique.', ['Code de conduite', 'Accusés de réception']],
     ['Les conflits d\'intérêts sont-ils déclarés et gérés ?', 'Recherche de déclarations et de mesures en cas de conflit.', ['Registre des conflits d\'intérêts']]]],
  ['RSK-01', D[1], 'evaluation_risques', 'Identifier et évaluer les risques, y compris de fraude.', 'Risques majeurs non anticipés.',
    'Cartographie des risques mise à jour et revue par la direction.', 'Direction', 'Annuelle',
    ['Cartographie des risques', 'PV de revue'], ['inspection', 'entretien'], 'Cartographie datée de moins de 12 mois, avec responsables et mesures.', 'moderee',
    [['Une cartographie des risques à jour existe-t-elle ?', 'Elle doit identifier les risques, leur gravité et les mesures prévues.', ['Cartographie des risques']],
     ['Les risques de fraude sont-ils spécifiquement évalués ?', 'Recherche d\'une analyse des scénarios de fraude.', ['Politique antifraude', 'Analyse des risques de fraude']]]],
  ['RSK-02', D[1], 'information_communication', 'Permettre le signalement des irrégularités.', 'Fraudes non signalées.',
    'Dispositif d\'alerte confidentiel et traitement documenté des signalements.', 'Direction / Conformité', 'Permanente',
    ['Procédure d\'alerte', 'Registre des signalements'], ['inspection', 'entretien'], 'Canal accessible et signalements traités.', 'moderee',
    [['Existe-t-il un canal de signalement confidentiel connu du personnel ?', 'On vérifie la possibilité de signaler sans crainte.', ['Procédure d\'alerte']]]],
  ['AUT-01', D[2], 'activites_controle', 'Garantir que chaque engagement et paiement est autorisé au bon niveau.', 'Dépenses non autorisées.',
    'Matrice des délégations avec seuils ; approbation formelle avant engagement et paiement.', 'Direction financière', 'Chaque opération',
    ['Matrice des délégations', 'Pièces visées'], ['inspection', 'echantillon', 'analyse_donnees'], '100 % des opérations de l\'échantillon approuvées au niveau requis.', 'elevee',
    [['Une matrice des délégations de pouvoir avec seuils est-elle formalisée ?', 'Qui peut approuver quoi et jusqu\'à quel montant.', ['Matrice des délégations', 'Procédures financières']],
     ['Les paiements testés portent-ils une approbation au niveau requis ?', 'Contrôle sur échantillon des visas et signatures.', ['Pièces de paiement de l\'échantillon']]], ['T05', 'T04']],
  ['SOD-01', D[3], 'activites_controle', 'Séparer initiation, approbation, paiement et enregistrement.', 'Erreurs ou détournements non détectés.',
    'Tâches incompatibles attribuées à des personnes différentes ; contrôles compensatoires documentés si effectif réduit.', 'Direction', 'Permanente',
    ['Organigramme', 'Fiches de poste', 'Pièces visées'], ['inspection', 'analyse_donnees', 'observation'], 'Aucune opération initiée, approuvée et payée par la même personne.', 'elevee',
    [['Les fonctions d\'initiation, d\'approbation, de paiement et d\'enregistrement sont-elles séparées ?', 'Une même personne ne doit pas tout faire seule.', ['Organigramme', 'Fiches de poste']],
     ['En cas d\'effectif réduit, existe-t-il des contrôles compensatoires ?', 'Ex. revue mensuelle par la direction.', ['Preuves de revue']]], ['T10', 'E11']],
  ['TRE-01', D[4], 'activites_controle', 'Garantir l\'exactitude des soldes bancaires.', 'Détournements ou erreurs bancaires non détectés.',
    'Rapprochements bancaires mensuels préparés et revus par une personne indépendante.', 'Comptable / RAF', 'Mensuelle',
    ['Rapprochements signés', 'Relevés bancaires'], ['inspection', 'reexecution', 'analyse_donnees'], 'Rapprochement mensuel pour chaque compte, revu dans les 15 jours, écarts expliqués.', 'elevee',
    [['Chaque compte bancaire est-il rapproché chaque mois ?', 'Comparer le solde comptable et le relevé bancaire.', ['Rapprochements bancaires de la période', 'Relevés bancaires']],
     ['Les rapprochements sont-ils revus et signés par une autre personne ?', 'Le préparateur ne doit pas être le seul à les voir.', ['Rapprochements signés']]], ['T11']],
  ['TRE-02', D[4], 'activites_controle', 'Protéger les espèces.', 'Vol ou utilisation abusive de la caisse.',
    'Plafond de caisse, inventaires de caisse inopinés et procès-verbaux signés.', 'Caissier / RAF', 'Mensuelle',
    ['PV d\'inventaire de caisse', 'Brouillard de caisse'], ['observation', 'recalcul', 'inspection'], 'Inventaire mensuel concordant avec le brouillard.', 'elevee',
    [['Des inventaires de caisse sont-ils réalisés et signés ?', 'Compter la caisse et comparer avec le livre de caisse.', ['PV d\'inventaire de caisse', 'Brouillard de caisse']]]],
  ['TRE-03', D[4], 'activites_controle', 'Justifier les avances dans les délais.', 'Avances non justifiées ou détournées.',
    'Suivi des avances, relances et blocage de nouvelles avances tant que les précédentes ne sont pas justifiées.', 'RAF', 'Mensuelle',
    ['État des avances', 'Pièces de liquidation'], ['analyse_donnees', 'inspection'], 'Aucune avance non justifiée au-delà du délai fixé.', 'elevee',
    [['Un état de suivi des avances est-il tenu et revu ?', 'Chaque avance doit être justifiée dans un délai défini.', ['État des avances', 'Procédure des avances']]], ['T12']],
  ['ACH-01', D[5], 'activites_controle', 'Mettre en concurrence les fournisseurs selon des seuils.', 'Surfacturation, favoritisme.',
    'Procédure d\'achat avec seuils : cotations, PV de sélection, bon de commande, réception.', 'Logistique / Achats', 'Chaque achat',
    ['Proformas', 'PV de sélection', 'Bons de commande', 'Bons de livraison'], ['inspection', 'echantillon'], 'Dossier complet selon le seuil pour 100 % de l\'échantillon.', 'elevee',
    [['La procédure d\'achat fixe-t-elle des seuils et le nombre de cotations requises ?', 'Les seuils déterminent les pièces exigées.', ['Manuel des procédures d\'achat']],
     ['Les dossiers d\'achat testés sont-ils complets (cotations, PV, BC, BL, facture) ?', 'Inspection des dossiers de l\'échantillon.', ['Dossiers d\'achat']]], ['A10', 'T07']],
  ['ACH-02', D[5], 'activites_controle', 'Fiabiliser le fichier des fournisseurs.', 'Fournisseurs fictifs, paiements détournés.',
    'Création et modification des fournisseurs (dont coordonnées bancaires) validées et tracées.', 'Comptabilité fournisseurs', 'Chaque création',
    ['Fiches fournisseurs', 'Pièces d\'identification'], ['analyse_donnees', 'inspection'], 'Aucun doublon ni compte bancaire partagé non expliqué.', 'elevee',
    [['La création d\'un fournisseur exige-t-elle des pièces d\'identification et une validation ?', 'RCCM, NIF, coordonnées bancaires vérifiées.', ['Procédure fournisseurs', 'Fiches fournisseurs']]], ['T08', 'T09', 'A09']],
  ['CPT-01', D[6], 'activites_controle', 'Produire une information financière fiable et à temps.', 'États financiers erronés.',
    'Clôtures mensuelles, justification des soldes, revue des écritures manuelles.', 'Chef comptable', 'Mensuelle',
    ['Balance', 'Justificatifs de soldes', 'Journal des écritures manuelles'], ['inspection', 'analyse_donnees', 'rapprochement'], 'Soldes significatifs justifiés ; écritures manuelles revues.', 'elevee',
    [['Les soldes des comptes significatifs sont-ils justifiés à chaque clôture ?', 'Chaque solde doit être expliqué par un détail.', ['Balance', 'Dossier de justification des soldes']],
     ['Les écritures manuelles sont-elles revues et justifiées ?', 'Elles présentent un risque plus élevé.', ['Journal des OD', 'Justificatifs']]], ['T14', 'T18', 'E12']],
  ['CPT-02', D[6], 'activites_controle', 'Appliquer correctement les devises et taux.', 'Erreurs de conversion.',
    'Taux de change documentés et appliqués selon la politique ; contrôle des conversions.', 'Comptable', 'Chaque opération en devise',
    ['Politique de change', 'Table des taux'], ['recalcul', 'analyse_donnees'], 'Écart de conversion inférieur à la tolérance.', 'moderee',
    [['Une politique de taux de change est-elle définie et appliquée ?', 'Source des taux et date d\'application.', ['Politique de change', 'Taux utilisés']]], ['T17']],
  ['RH-01', D[7], 'activites_controle', 'Ne payer que du personnel réel, sous contrat valide.', 'Employés fictifs, paie indue.',
    'Dossiers du personnel complets ; paie rapprochée des contrats et des présences ; validation de la paie.', 'RH / RAF', 'Mensuelle',
    ['Contrats', 'Pièces d\'identité', 'Fiches de présence', 'États de paie validés'], ['rapprochement', 'echantillon', 'analyse_donnees'], 'Chaque salarié payé a un contrat valide et un dossier complet.', 'elevee',
    [['Chaque salarié payé dispose-t-il d\'un contrat signé et valide sur la période ?', 'Rapprocher l\'état de paie et les contrats.', ['Contrats de travail', 'États de paie']],
     ['La paie est-elle rapprochée des présences et validée avant paiement ?', 'Contrôle des feuilles de présence et des validations.', ['Feuilles de présence', 'Validation de paie']]], ['T16', 'A07', 'E10']],
  ['IMM-01', D[8], 'activites_controle', 'Protéger et suivre les immobilisations.', 'Perte ou détournement d\'actifs.',
    'Registre des immobilisations, étiquetage et inventaire physique au moins annuel.', 'Logistique', 'Annuelle',
    ['Registre des immobilisations', 'PV d\'inventaire'], ['observation', 'rapprochement'], 'Inventaire physique annuel rapproché du registre.', 'moderee',
    [['Un inventaire physique des immobilisations a-t-il été réalisé et rapproché du registre ?', 'Comparer ce qui existe physiquement et ce qui est enregistré.', ['PV d\'inventaire', 'Registre']]], ['E08', 'E09']],
  ['DOC-01', D[9], 'information_communication', 'Conserver une piste d\'audit complète.', 'Impossibilité de justifier les opérations.',
    'Archivage centralisé, dossier complet par opération, référencement unique.', 'Comptabilité', 'Permanente',
    ['Plan de classement', 'Dossiers d\'opérations'], ['inspection', 'echantillon'], 'Pièces retrouvées pour 100 % de l\'échantillon.', 'elevee',
    [['Chaque opération dispose-t-elle d\'un dossier complet retrouvable ?', 'Les pièces doivent être centralisées et référencées.', ['Dossiers de l\'échantillon']]], ['T06', 'T15']],
  ['SI-01', D[10], 'activites_controle', 'Limiter les accès aux systèmes au strict nécessaire.', 'Accès non autorisés, modifications frauduleuses.',
    'Gestion des habilitations, revue périodique des droits, retrait des accès des partants.', 'Responsable informatique', 'Semestrielle',
    ['Liste des utilisateurs et droits', 'Revues des habilitations'], ['inspection', 'analyse_donnees'], 'Aucun droit incompatible non justifié ; comptes des partants désactivés.', 'elevee',
    [['Les droits d\'accès sont-ils revus périodiquement ?', 'Revue documentée des comptes et profils.', ['Extraction des habilitations', 'PV de revue']]], ['E11']],
  ['SI-02', D[10], 'activites_controle', 'Garantir la disponibilité des données.', 'Perte de données.',
    'Sauvegardes régulières, externalisées et tests de restauration.', 'Responsable informatique', 'Hebdomadaire',
    ['Journal des sauvegardes', 'PV de test de restauration'], ['inspection', 'reexecution'], 'Sauvegarde récente et test de restauration réussi dans l\'année.', 'moderee',
    [['Les sauvegardes sont-elles régulières et testées ?', 'Une sauvegarde non testée n\'est pas fiable.', ['Journal des sauvegardes', 'Preuve de test']]]],
  ['CNF-01', D[11], 'pilotage', 'Mettre en œuvre les recommandations antérieures.', 'Répétition des faiblesses.',
    'Plan d\'action suivi avec responsables, échéances et preuves.', 'Direction', 'Trimestrielle',
    ['Tableau de suivi des recommandations'], ['inspection', 'entretien'], 'Recommandations échues mises en œuvre ou justifiées.', 'moderee',
    [['Les recommandations des audits précédents sont-elles suivies ?', 'Statut, responsable et preuve pour chacune.', ['Rapports antérieurs', 'Tableau de suivi']]]],
  ['CNF-02', D[11], 'pilotage', 'Respecter les obligations légales et fiscales.', 'Pénalités, sanctions.',
    'Calendrier des obligations et contrôle de leur respect.', 'RAF', 'Mensuelle',
    ['Calendrier fiscal et social', 'Déclarations et quittances'], ['inspection'], 'Toutes les déclarations déposées et payées à temps.', 'moderee',
    [['Les déclarations fiscales et sociales sont-elles déposées et payées dans les délais ?', 'Rapprocher le calendrier et les quittances.', ['Déclarations', 'Quittances']]]],
];

const ASBL: Raw[] = [
  ['PRJ-01', 'Conformité aux accords de financement', 'activites_controle', 'Respecter les conventions de financement.', 'Dépenses inéligibles à rembourser au bailleur.',
    'Revue d\'éligibilité de chaque dépense (nature, période, budget, nécessité) avant paiement.', 'Responsable financier projet', 'Chaque opération',
    ['Conventions de financement', 'Budgets approuvés'], ['inspection', 'echantillon', 'analyse_donnees'], 'Dépenses éligibles, dans la période et le budget.', 'critique',
    [['Chaque dépense est-elle vérifiée par rapport à la convention et au budget du bailleur ?', 'Nature, période et ligne budgétaire autorisées.', ['Convention', 'Budget', 'Pièces de dépenses']]], ['A01', 'A02', 'A03', 'T13']],
  ['PRJ-02', 'Comptabilité analytique par projet / bailleur', 'information_communication', 'Imputer correctement les dépenses.', 'Imputations erronées, rapports financiers faux.',
    'Codification analytique (projet, bailleur, activité, ligne) obligatoire et revue.', 'Comptable', 'Mensuelle',
    ['Plan analytique', 'Grand livre analytique'], ['analyse_donnees', 'rapprochement'], 'Toutes les dépenses codifiées et rapprochées du rapport financier.', 'elevee',
    [['Toutes les dépenses portent-elles un code projet, bailleur et ligne budgétaire ?', 'Indispensable au rapport financier.', ['Grand livre analytique']]], ['A01']],
  ['PRJ-03', 'Fonds affectés et non affectés', 'activites_controle', 'Séparer les fonds affectés.', 'Utilisation de fonds affectés à d\'autres fins.',
    'Suivi distinct des fonds affectés (comptes ou analytique) et rapprochement périodique.', 'RAF', 'Mensuelle',
    ['Suivi des fonds par bailleur'], ['rapprochement'], 'Soldes par bailleur cohérents avec les fonds reçus et dépensés.', 'elevee',
    [['Les fonds de chaque bailleur sont-ils suivis séparément ?', 'Le solde par bailleur doit être connu.', ['Suivi des fonds', 'Relevés']]], ['T18']],
  ['PRJ-04', 'Double financement', 'activites_controle', 'Éviter la double imputation.', 'Une dépense financée deux fois.',
    'Contrôle de l\'unicité des pièces imputées (tampon « payé / financé par ») et revue croisée des rapports.', 'Comptable', 'Chaque opération',
    ['Pièces tamponnées', 'Rapports financiers par bailleur'], ['analyse_donnees', 'inspection'], 'Aucune pièce imputée à plusieurs bailleurs.', 'critique',
    [['Les pièces sont-elles marquées du projet/bailleur qui les finance ?', 'Empêche la réutilisation d\'une pièce.', ['Pièces originales']]], ['A04', 'T02']],
  ['PRJ-05', 'Dossiers de paiement', 'activites_controle', 'Disposer d\'un dossier de paiement complet.', 'Paiements non justifiés.',
    'Checklist par type de dépense : voucher/bon de caisse, reçu signé, facture, pièce d\'identité selon procédure.', 'Comptable', 'Chaque opération',
    ['Checklist de justification', 'Dossiers de paiement'], ['inspection', 'echantillon'], 'Dossier complet selon la checklist.', 'elevee',
    [['Chaque paiement est-il appuyé d\'un voucher ou bon de caisse et d\'un reçu signé ?', 'Preuve que le bénéficiaire a reçu les fonds.', ['Vouchers', 'Reçus signés']],
     ['Une pièce d\'identité du bénéficiaire est-elle exigée lorsque la procédure le prévoit ?', 'Participants, perdiems, salaires en espèces...', ['Copies des pièces d\'identité']]], ['A05', 'A06', 'T06', 'T15']],
  ['PRJ-06', 'Personnel des projets', 'activites_controle', 'Justifier les dépenses de personnel.', 'Charges de personnel non justifiées.',
    'Contrats, dossiers du personnel, feuilles de temps et états de paie rapprochés.', 'RH', 'Mensuelle',
    ['Contrats', 'Feuilles de temps', 'États de paie'], ['rapprochement', 'echantillon'], 'Contrat valide et temps justifié pour chaque charge imputée.', 'elevee',
    [['Les salaires imputés aux projets sont-ils appuyés de contrats valides et de feuilles de temps ?', 'Rapprochement paie / contrats / temps.', ['Contrats', 'Feuilles de temps']]], ['A07', 'T16']],
  ['PRJ-07', 'Procédures d\'achat projet', 'activites_controle', 'Respecter les seuils de passation.', 'Achats non concurrentiels.',
    'Cotations, PV, bons de commande et de livraison selon les seuils de la procédure ou du bailleur.', 'Logistique', 'Chaque achat',
    ['Dossiers d\'achat'], ['inspection', 'echantillon'], 'Dossier conforme au seuil applicable.', 'elevee',
    [['Les achats respectent-ils les seuils et pièces exigés (proformas, PV, BC, BL) ?', 'Comparer chaque dossier au seuil.', ['Dossiers d\'achat']]], ['A10', 'A08']],
  ['PRJ-08', 'Contrats de prestations, locations et assurances', 'activites_controle', 'Encadrer les engagements récurrents.', 'Paiements sans base contractuelle.',
    'Contrat signé avant tout paiement de prestation, location ou assurance.', 'Logistique / Juridique', 'Chaque contrat',
    ['Contrats signés'], ['inspection'], 'Contrat signé et valide pour chaque paiement.', 'moderee',
    [['Chaque prestation, location ou assurance payée est-elle couverte par un contrat signé ?', 'Le contrat fixe prix et obligations.', ['Contrats']]], ['A11']],
  ['PRJ-09', 'Activités et missions', 'activites_controle', 'Justifier la réalité des activités.', 'Activités fictives ou non réalisées.',
    'TDR validés avant l\'activité, ordre de mission, rapport d\'activité ou de mission.', 'Chef de projet', 'Chaque activité',
    ['TDR validés', 'Ordres de mission', 'Rapports'], ['inspection', 'echantillon'], 'TDR, OM et rapport pour chaque activité testée.', 'elevee',
    [['Chaque activité a-t-elle des TDR validés avant sa réalisation ?', 'Les TDR définissent l\'objet et le budget.', ['TDR']],
     ['Chaque mission a-t-elle un ordre de mission et un rapport ?', 'Preuve de réalisation.', ['Ordres de mission', 'Rapports de mission']]], ['A12', 'A13', 'A14']],
  ['PRJ-10', 'Listes de présence et bénéficiaires', 'activites_controle', 'Justifier les participants et bénéficiaires.', 'Participants fictifs, perdiems indus.',
    'Listes signées, contrôlées et rapprochées des paiements de perdiems.', 'Chef de projet', 'Chaque activité',
    ['Listes de présence signées', 'États de paiement'], ['rapprochement', 'inspection'], 'Participants payés = participants signataires.', 'elevee',
    [['Les listes de présence ou de bénéficiaires sont-elles signées et rapprochées des paiements ?', 'Le nombre payé doit correspondre aux signatures.', ['Listes de présence', 'États de paiement des perdiems']]], ['A15', 'A18']],
  ['PRJ-11', 'Frais de voyage', 'activites_controle', 'Justifier les déplacements.', 'Voyages fictifs ou surfacturés.',
    'Billets, cartes d\'embarquement, go-pass et pièces de liquidation exigés.', 'Logistique', 'Chaque voyage',
    ['Billets', 'Cartes d\'embarquement', 'Go-pass'], ['inspection', 'echantillon'], 'Preuve de transport pour chaque voyage payé.', 'moderee',
    [['Les frais de voyage sont-ils appuyés de preuves de transport (billet, carte d\'embarquement, go-pass) ?', 'Preuve que le voyage a eu lieu.', ['Cartes d\'embarquement', 'Go-pass']]], ['A16']],
  ['PRJ-12', 'Avances de mission', 'activites_controle', 'Liquider les avances de mission.', 'Avances non justifiées.',
    'Liquidation dans le délai fixé après la mission avec pièces.', 'RAF', 'Chaque mission',
    ['Pièces de liquidation'], ['analyse_donnees'], 'Avances liquidées dans le délai.', 'elevee',
    [['Les avances de mission sont-elles liquidées dans le délai fixé ?', 'Comparer date de mission et date de liquidation.', ['État des avances', 'Pièces de liquidation']]], ['A17', 'T12']],
  ['PRJ-13', 'Suivi-évaluation (MEAL)', 'pilotage', 'Rapprocher réalisations et dépenses.', 'Dépenses sans réalisation correspondante.',
    'Rapprochement périodique entre indicateurs de réalisation et dépenses par activité.', 'Responsable S&E', 'Trimestrielle',
    ['Rapports de suivi', 'Preuves de réalisation'], ['rapprochement', 'entretien'], 'Toute activité dépensée a une preuve de réalisation.', 'moderee',
    [['Les dépenses par activité sont-elles rapprochées des preuves de réalisation ?', 'Cohérence entre ce qui est payé et ce qui est réalisé.', ['Rapports S&E', 'Preuves de réalisation']]]],
  ['PRJ-14', 'Biens financés sur projets', 'activites_controle', 'Suivre les biens acquis sur fonds de projets.', 'Perte ou non-transfert des biens.',
    'Inventaire des biens par projet et procédure de transfert en fin de projet.', 'Logistique', 'Annuelle',
    ['Inventaire par projet', 'PV de transfert'], ['observation', 'inspection'], 'Biens inventoriés et transferts documentés.', 'moderee',
    [['Les biens financés par chaque projet sont-ils inventoriés et leur transfert documenté en fin de projet ?', 'Suivi patrimonial par bailleur.', ['Inventaire', 'PV de transfert']]], ['E08']],
  ['PRJ-15', 'Clauses particulières des bailleurs', 'activites_controle', 'Respecter les clauses spécifiques.', 'Non-conformité contractuelle.',
    'Liste des clauses particulières paramétrée par bailleur et contrôlée.', 'Responsable conformité', 'Par convention',
    ['Conventions', 'Checklist des clauses'], ['inspection'], 'Clauses respectées ou dérogations obtenues.', 'elevee',
    [['Les clauses particulières de chaque bailleur sont-elles identifiées et respectées ?', 'Visibilité, procédures d\'achat, rapports... (à paramétrer).', ['Conventions', 'Correspondances bailleur']]]],
];

const ENT: Raw[] = [
  ['VEN-01', 'Cycle ventes', 'activites_controle', 'Ne facturer que des ventes réelles et livrées.', 'Chiffre d\'affaires fictif ou non facturé.',
    'Facturation sur commande et preuve de livraison ; séquence de factures continue.', 'Service commercial', 'Chaque vente',
    ['Commandes', 'Bons de livraison', 'Factures'], ['rapprochement', 'analyse_donnees'], 'Chaque facture appuyée d\'une commande et d\'une livraison.', 'elevee',
    [['Chaque facture de vente est-elle appuyée d\'une commande et d\'une preuve de livraison ?', 'Rapprochement commande / livraison / facture.', ['Commandes', 'BL', 'Factures']]], ['E01', 'T03']],
  ['VEN-02', 'Cycle ventes', 'activites_controle', 'Contrôler avoirs, remises et annulations.', 'Avoirs fictifs, détournement d\'encaissements.',
    'Avoirs et annulations approuvés par un responsable indépendant.', 'Direction commerciale', 'Chaque avoir',
    ['Avoirs approuvés'], ['inspection', 'analyse_donnees'], 'Tout avoir approuvé et justifié.', 'moderee',
    [['Les avoirs et annulations sont-ils approuvés et justifiés ?', 'Ils réduisent le chiffre d\'affaires.', ['Avoirs', 'Approbations']]], ['E02']],
  ['VEN-03', 'Créances et recouvrement', 'activites_controle', 'Maîtriser le risque client.', 'Créances irrécouvrables.',
    'Limites de crédit, balance âgée revue, relances et provisions.', 'Crédit client', 'Mensuelle',
    ['Balance âgée', 'Limites de crédit'], ['analyse_donnees'], 'Aucun dépassement non autorisé ; créances anciennes provisionnées.', 'moderee',
    [['Les limites de crédit sont-elles fixées et respectées ?', 'Bloquer les ventes au-delà de la limite.', ['Fichier clients', 'Balance âgée']]], ['E05', 'E06']],
  ['ACE-01', 'Cycle achats', 'activites_controle', 'Rapprocher commande, réception et facture.', 'Paiement de biens non reçus.',
    'Rapprochement à trois voies avant paiement.', 'Comptabilité fournisseurs', 'Chaque facture',
    ['BC', 'Bons de réception', 'Factures'], ['rapprochement', 'analyse_donnees'], 'Écart ≤ tolérance pour chaque facture payée.', 'elevee',
    [['Les factures sont-elles rapprochées des commandes et réceptions avant paiement ?', 'Rapprochement à trois voies.', ['BC', 'Bons de réception', 'Factures']]], ['T07', 'E03']],
  ['ACE-02', 'Dettes fournisseurs', 'pilotage', 'Suivre les dettes.', 'Dettes anciennes non expliquées.',
    'Balance âgée fournisseurs revue et soldes anciens justifiés.', 'Comptabilité', 'Mensuelle',
    ['Balance âgée fournisseurs'], ['analyse_donnees'], 'Dettes anciennes justifiées.', 'faible',
    [['Les dettes fournisseurs anciennes sont-elles analysées ?', 'Repérer litiges et erreurs.', ['Balance âgée']]], ['E05']],
  ['STK-01', 'Stocks', 'activites_controle', 'Fiabiliser les quantités en stock.', 'Pertes, vols, valorisation erronée.',
    'Inventaires physiques, analyse des écarts et blocage des stocks négatifs.', 'Magasinier / Contrôle de gestion', 'Annuelle',
    ['PV d\'inventaire', 'Fiches de stock'], ['observation', 'rapprochement', 'analyse_donnees'], 'Écarts d\'inventaire analysés ; aucun stock négatif.', 'elevee',
    [['Des inventaires physiques sont-ils réalisés et les écarts analysés ?', 'Comparaison stock théorique et physique.', ['PV d\'inventaire', 'Analyse des écarts']]], ['E07']],
  ['FIS-01', 'Fiscalité', 'activites_controle', 'Respecter les obligations déclaratives.', 'Redressements, pénalités.',
    'Calendrier fiscal, revue des déclarations, rapprochement avec la comptabilité.', 'RAF', 'Mensuelle',
    ['Déclarations', 'Rapprochements TVA/IS'], ['rapprochement', 'inspection'], 'Déclarations rapprochées de la comptabilité.', 'moderee',
    [['Les déclarations fiscales sont-elles rapprochées de la comptabilité ?', 'TVA collectée/déductible, impôts.', ['Déclarations', 'Grand livre']]]],
  ['CLO-01', 'Clôture comptable', 'activites_controle', 'Fiabiliser les écritures de clôture et le cut-off.', 'Résultat manipulé.',
    'Écritures de clôture justifiées et approuvées ; tests de cut-off.', 'Chef comptable', 'Annuelle',
    ['Journal des écritures de clôture', 'Justificatifs'], ['inspection', 'analyse_donnees'], 'Écritures justifiées et approuvées.', 'elevee',
    [['Les écritures de clôture sont-elles justifiées et approuvées ?', 'Provisions, régularisations, cut-off.', ['Journal OD de clôture', 'Justificatifs']]], ['E12', 'T14']],
  ['CTX-01', 'Contrats, contentieux et engagements hors bilan', 'information_communication', 'Recenser les engagements.', 'Passifs non comptabilisés.',
    'Registre des contrats, contentieux et engagements, revu à la clôture.', 'Juridique', 'Annuelle',
    ['Registre des contentieux', 'Lettres d\'avocats'], ['inspection', 'entretien'], 'Engagements recensés et provisionnés si nécessaire.', 'moderee',
    [['Les contentieux et engagements hors bilan sont-ils recensés et évalués ?', 'Garanties, cautions, litiges.', ['Registre', 'Confirmations d\'avocats']]]],
  ['SIE-01', 'Gestion des changements et continuité', 'activites_controle', 'Maîtriser les changements informatiques.', 'Modifications non autorisées des systèmes.',
    'Changements demandés, testés et approuvés ; plan de continuité.', 'DSI', 'Chaque changement',
    ['Demandes de changement', 'PCA'], ['inspection'], 'Changements tracés et approuvés.', 'moderee',
    [['Les changements des systèmes sont-ils testés et approuvés ?', 'Traçabilité des mises en production.', ['Tickets de changement']]]],
];

export const CONTROLS: ControlDef[] = [...build('commun', COMMUN), ...build('asbl', ASBL), ...build('entreprise', ENT)];

export function controlsForProfile(profile: 'asbl' | 'entreprise'): ControlDef[] {
  return CONTROLS.filter((c) => c.library === 'commun' || c.library === profile);
}
