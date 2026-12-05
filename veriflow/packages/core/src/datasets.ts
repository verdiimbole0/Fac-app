// Jeux de données importables : schéma normalisé, types et alias pour la correspondance automatique.

export type FieldType = 'string' | 'amount' | 'date' | 'bool' | 'number' | 'currency';
export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  aliases?: string[];
  help?: string;
}
export interface DatasetDef {
  key: string;
  label: string;
  description: string;
  /** Champs constituant l'identité métier d'une ligne (pour réimporter sans dupliquer). */
  identity: string[];
  fields: FieldDef[];
}

const f = (key: string, label: string, type: FieldType, aliases: string[] = [], required = false, help?: string): FieldDef =>
  ({ key, label, type, aliases, required, help });

export const DATASETS: DatasetDef[] = [
  {
    key: 'operations',
    label: 'Opérations / dépenses / paiements',
    description: 'Grand livre des dépenses ou journal des paiements : une ligne par opération. Base de la plupart des règles.',
    identity: ['ref', 'date', 'amount'],
    fields: [
      f('ref', 'Référence de l\'opération', 'string', ['reference', 'n° piece', 'numero piece', 'piece', 'voucher no', 'num', 'n°', 'id operation', 'ref operation'], true),
      f('date', 'Date', 'date', ['date operation', 'date paiement', 'date de paiement', 'date piece'], true),
      f('amount', 'Montant', 'amount', ['montant', 'montant usd', 'debit', 'valeur', 'montant paye', 'montant raf'], true),
      f('currency', 'Devise', 'currency', ['devise', 'monnaie', 'ccy']),
      f('fx_rate', 'Taux de change appliqué', 'number', ['taux', 'taux de change', 'rate']),
      f('amount_converted', 'Montant converti (devise de la mission)', 'amount', ['montant converti', 'contre valeur', 'contrevaleur']),
      f('description', 'Libellé', 'string', ['libelle', 'objet', 'designation', 'narration', 'description']),
      f('category', 'Catégorie de dépense', 'string', ['categorie', 'nature', 'type depense', 'rubrique'], false,
        'ex. personnel, voyage, achat, prestation, location, assurance, perdiem, avance_mission, transport, autre'),
      f('third_party', 'Fournisseur / bénéficiaire', 'string', ['fournisseur', 'beneficiaire', 'tiers', 'payee', 'supplier']),
      f('third_party_id', 'Identifiant du tiers', 'string', ['code fournisseur', 'id tiers', 'code tiers']),
      f('beneficiary_account', 'Compte bancaire du bénéficiaire', 'string', ['iban', 'compte beneficiaire', 'rib', 'numero compte']),
      f('invoice_no', 'N° de facture', 'string', ['facture', 'numero facture', 'n° facture', 'invoice']),
      f('invoice_date', 'Date de facture', 'date', ['date facture']),
      f('invoice_amount', 'Montant facturé', 'amount', ['montant facture']),
      f('po_ref', 'Bon de commande', 'string', ['bc', 'bon de commande', 'po', 'commande']),
      f('po_amount', 'Montant commandé', 'amount', ['montant commande', 'montant bc']),
      f('po_date', 'Date de commande', 'date', ['date commande', 'date bc']),
      f('delivery_ref', 'Bon de livraison / réception', 'string', ['bl', 'bon de livraison', 'reception', 'bon de reception']),
      f('delivery_date', 'Date de livraison', 'date', ['date livraison', 'date reception']),
      f('received_amount', 'Montant réceptionné', 'amount', ['montant receptionne', 'montant livre']),
      f('quotes_count', 'Nombre de cotations / proformas', 'number', ['proformas', 'cotations', 'nb proformas']),
      f('procurement_pv', 'PV de sélection / dépouillement', 'bool', ['pv', 'pv selection', 'proces verbal']),
      f('contract_ref', 'Contrat', 'string', ['contrat', 'ref contrat']),
      f('supporting_doc', 'Pièce justificative présente', 'bool', ['piece justificative', 'justificatif', 'pj']),
      f('voucher', 'Voucher / bon de caisse / reçu signé', 'bool', ['bon de caisse', 'recu signe', 'voucher', 'recu']),
      f('id_document', 'Pièce d\'identité du bénéficiaire', 'bool', ['piece identite', 'carte identite', 'id']),
      f('approved_by', 'Approuvé par', 'string', ['approbateur', 'valide par', 'autorise par', 'approved by']),
      f('prepared_by', 'Préparé / initié par', 'string', ['prepare par', 'initie par', 'demandeur', 'saisi par']),
      f('paid_by', 'Payé / décaissé par', 'string', ['paye par', 'caissier', 'decaisse par']),
      f('entry_user', 'Utilisateur de saisie', 'string', ['utilisateur', 'user', 'operateur']),
      f('posting_date', 'Date de comptabilisation', 'date', ['date saisie', 'date comptabilisation', 'date ecriture']),
      f('account', 'Compte comptable', 'string', ['compte', 'compte general', 'gl account']),
      f('project', 'Projet', 'string', ['code projet', 'projet']),
      f('funder', 'Bailleur', 'string', ['bailleur', 'donateur', 'financeur', 'donor']),
      f('budget_line', 'Ligne budgétaire', 'string', ['ligne budgetaire', 'budget line', 'rubrique budgetaire']),
      f('activity_ref', 'Activité', 'string', ['activite', 'code activite']),
      f('tdr', 'TDR validés', 'bool', ['tdr', 'termes de reference']),
      f('activity_report', 'Rapport d\'activité / de mission', 'bool', ['rapport activite', 'rapport mission', 'rapport']),
      f('mission_order', 'Ordre de mission', 'bool', ['ordre de mission', 'om']),
      f('attendance_list', 'Liste de présence / bénéficiaires signée', 'bool', ['liste de presence', 'liste beneficiaires', 'emargement']),
      f('transport_proof', 'Preuve de transport (billet, carte d\'embarquement, go-pass)', 'bool', ['carte embarquement', 'go pass', 'billet', 'preuve transport']),
      f('participants_count', 'Nombre de participants', 'number', ['participants', 'nb participants']),
      f('perdiem_rate', 'Taux de perdiem', 'amount', ['taux perdiem', 'perdiem unitaire']),
      f('employee_id', 'Matricule employé', 'string', ['matricule', 'id employe', 'code employe']),
      f('payment_method', 'Mode de paiement', 'string', ['mode paiement', 'moyen paiement']),
      f('is_manual', 'Écriture manuelle', 'bool', ['manuelle', 'ecriture manuelle']),
      f('closing_entry', 'Écriture de clôture / inventaire', 'bool', ['cloture', 'ecriture cloture']),
      f('justification', 'Justification de l\'écriture', 'string', ['justification', 'commentaire']),
    ],
  },
  {
    key: 'tiers', label: 'Fournisseurs / bénéficiaires (fichier des tiers)',
    description: 'Référentiel des tiers : sert aux doublons de tiers, comptes bancaires partagés, mentions obligatoires.',
    identity: ['id'],
    fields: [
      f('id', 'Code tiers', 'string', ['code', 'code fournisseur', 'id'], true),
      f('name', 'Nom / raison sociale', 'string', ['nom', 'raison sociale', 'fournisseur'], true),
      f('tax_id', 'N° fiscal / NIF', 'string', ['nif', 'numero fiscal', 'tax id', 'impot']),
      f('rccm', 'RCCM', 'string', ['rccm', 'registre commerce']),
      f('id_nat', 'Identification nationale', 'string', ['id nat', 'idnat']),
      f('address', 'Adresse', 'string', ['adresse']),
      f('phone', 'Téléphone', 'string', ['telephone', 'tel']),
      f('bank_account', 'Compte bancaire', 'string', ['iban', 'rib', 'compte bancaire', 'numero compte']),
      f('credit_limit', 'Limite de crédit (clients)', 'amount', ['limite credit', 'plafond']),
      f('balance', 'Solde (clients)', 'amount', ['solde', 'encours']),
    ],
  },
  {
    key: 'employes', label: 'Personnel et contrats',
    description: 'Registre du personnel : contrats, dates, pièces d\'identité.',
    identity: ['employee_id'],
    fields: [
      f('employee_id', 'Matricule', 'string', ['matricule', 'id', 'code'], true),
      f('name', 'Nom', 'string', ['nom', 'nom complet'], true),
      f('contract_ref', 'Contrat', 'string', ['contrat', 'ref contrat']),
      f('contract_start', 'Début du contrat', 'date', ['date debut', 'debut contrat', 'date embauche']),
      f('contract_end', 'Fin du contrat', 'date', ['date fin', 'fin contrat']),
      f('id_document', 'Pièce d\'identité au dossier', 'bool', ['piece identite', 'cni']),
      f('base_salary', 'Salaire de base', 'amount', ['salaire', 'salaire base']),
    ],
  },
  {
    key: 'paie', label: 'États de paie',
    description: 'Une ligne par employé et par période de paie.',
    identity: ['employee_id', 'period'],
    fields: [
      f('employee_id', 'Matricule', 'string', ['matricule', 'id employe'], true),
      f('period', 'Période (AAAA-MM)', 'string', ['periode', 'mois'], true),
      f('gross', 'Brut', 'amount', ['brut', 'salaire brut'], true),
      f('net', 'Net', 'amount', ['net', 'net a payer']),
      f('days_present', 'Jours de présence', 'number', ['jours presence', 'presence']),
    ],
  },
  {
    key: 'avances', label: 'Avances (missions, fournisseurs, personnel)',
    description: 'Suivi des avances et de leur justification.',
    identity: ['ref'],
    fields: [
      f('ref', 'Référence', 'string', ['reference', 'n° avance'], true),
      f('beneficiary', 'Bénéficiaire', 'string', ['beneficiaire', 'nom']),
      f('date', 'Date de l\'avance', 'date', ['date'], true),
      f('amount', 'Montant avancé', 'amount', ['montant'], true),
      f('justified_amount', 'Montant justifié', 'amount', ['montant justifie', 'justifie']),
      f('justification_date', 'Date de justification', 'date', ['date justification', 'date liquidation']),
      f('kind', 'Type d\'avance', 'string', ['type', 'nature'], false, 'mission, fournisseur, personnel'),
    ],
  },
  {
    key: 'rapprochements', label: 'Rapprochements bancaires',
    description: 'Un rapprochement par compte et par fin de période.',
    identity: ['bank_account', 'period_end'],
    fields: [
      f('bank_account', 'Compte bancaire / caisse', 'string', ['compte', 'banque'], true),
      f('period_end', 'Fin de période', 'date', ['periode', 'date arrete'], true),
      f('reconciliation_date', 'Date du rapprochement', 'date', ['date rapprochement', 'date realisation']),
      f('prepared_by', 'Préparé par', 'string', ['prepare par']),
      f('reviewed_by', 'Revu par', 'string', ['revu par', 'valide par']),
      f('unexplained_difference', 'Écart non expliqué', 'amount', ['ecart', 'ecart non explique', 'difference']),
    ],
  },
  {
    key: 'budget', label: 'Budget (lignes budgétaires)',
    description: 'Budget autorisé par projet / bailleur / ligne.',
    identity: ['budget_line', 'project'],
    fields: [
      f('budget_line', 'Ligne budgétaire', 'string', ['ligne', 'code ligne', 'ligne budgetaire'], true),
      f('label', 'Libellé', 'string', ['libelle']),
      f('project', 'Projet', 'string', ['projet', 'code projet']),
      f('funder', 'Bailleur', 'string', ['bailleur', 'donateur']),
      f('amount', 'Montant budgété', 'amount', ['montant', 'budget'], true),
      f('period_start', 'Début de période éligible', 'date', ['debut', 'date debut']),
      f('period_end', 'Fin de période éligible', 'date', ['fin', 'date fin']),
    ],
  },
  {
    key: 'ventes', label: 'Factures de vente / avoirs',
    description: 'Journal des ventes : factures, avoirs, annulations.',
    identity: ['invoice_no'],
    fields: [
      f('invoice_no', 'N° de facture', 'string', ['facture', 'numero'], true),
      f('date', 'Date', 'date', ['date'], true),
      f('customer', 'Client', 'string', ['client']),
      f('amount', 'Montant', 'amount', ['montant', 'montant ttc'], true),
      f('order_ref', 'Commande client', 'string', ['commande', 'bc client']),
      f('delivery_ref', 'Preuve de livraison', 'string', ['bl', 'bon livraison']),
      f('is_credit_note', 'Avoir', 'bool', ['avoir']),
      f('cancelled', 'Annulée', 'bool', ['annulee', 'annule']),
      f('due_date', 'Échéance', 'date', ['echeance']),
      f('paid', 'Encaissée', 'bool', ['encaisse', 'paye', 'solde']),
    ],
  },
  {
    key: 'dettes', label: 'Dettes fournisseurs ouvertes',
    description: 'Balance âgée des dettes fournisseurs.',
    identity: ['ref'],
    fields: [
      f('ref', 'Facture / pièce', 'string', ['facture', 'reference'], true),
      f('supplier', 'Fournisseur', 'string', ['fournisseur']),
      f('date', 'Date', 'date', ['date'], true),
      f('amount', 'Montant restant dû', 'amount', ['montant', 'solde'], true),
    ],
  },
  {
    key: 'stocks', label: 'Stocks et inventaires',
    description: 'Quantités théoriques, inventoriées et valorisées par article.',
    identity: ['item'],
    fields: [
      f('item', 'Article', 'string', ['article', 'code article'], true),
      f('label', 'Désignation', 'string', ['designation', 'libelle']),
      f('qty_book', 'Quantité théorique', 'number', ['qte theorique', 'stock theorique', 'quantite'], true),
      f('qty_counted', 'Quantité inventoriée', 'number', ['qte inventaire', 'stock physique', 'comptage']),
      f('unit_cost', 'Coût unitaire', 'amount', ['cout unitaire', 'pu']),
    ],
  },
  {
    key: 'immobilisations', label: 'Immobilisations',
    description: 'Registre des immobilisations et amortissements.',
    identity: ['asset_id'],
    fields: [
      f('asset_id', 'Code immobilisation', 'string', ['code', 'n° immo'], true),
      f('label', 'Désignation', 'string', ['designation']),
      f('acquisition_date', 'Date d\'acquisition / mise en service', 'date', ['date acquisition', 'mise en service']),
      f('cost', 'Coût d\'acquisition', 'amount', ['cout', 'valeur origine'], true),
      f('useful_life_years', 'Durée d\'utilité (années)', 'number', ['duree', 'duree vie']),
      f('accumulated_depreciation', 'Amortissements cumulés comptabilisés', 'amount', ['amortissements cumules', 'cumul amortissement']),
      f('card', 'Fiche d\'immobilisation', 'bool', ['fiche']),
      f('last_inventory_date', 'Dernier inventaire physique', 'date', ['date inventaire', 'dernier inventaire']),
      f('project', 'Projet financeur', 'string', ['projet']),
    ],
  },
  {
    key: 'habilitations', label: 'Habilitations des utilisateurs',
    description: 'Droits / profils attribués dans les systèmes (ERP, banque en ligne...).',
    identity: ['user', 'right'],
    fields: [
      f('user', 'Utilisateur', 'string', ['utilisateur', 'login'], true),
      f('right', 'Droit / profil', 'string', ['droit', 'profil', 'role'], true),
      f('system', 'Système', 'string', ['systeme', 'application']),
    ],
  },
  {
    key: 'soldes', label: 'Soldes grand livre vs auxiliaires / suivis',
    description: 'Comparaison des soldes entre grand livre, balance, auxiliaires et tableaux de suivi.',
    identity: ['account'],
    fields: [
      f('account', 'Compte', 'string', ['compte'], true),
      f('gl_balance', 'Solde grand livre', 'amount', ['solde gl', 'grand livre'], true),
      f('sub_balance', 'Solde auxiliaire / suivi', 'amount', ['solde auxiliaire', 'auxiliaire', 'suivi'], true),
    ],
  },
];

export function getDataset(key: string): DatasetDef {
  const d = DATASETS.find((x) => x.key === key);
  if (!d) throw new Error(`Jeu de données inconnu : ${key}`);
  return d;
}
