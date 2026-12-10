// The words of the organisations (the tenant): the picker, the creation form,
// the switcher and an organisation's home. They merge into the app's resources
// (index.ts); both languages hold the same keys (organisations.spec.ts).
export const resources = {
  en: {
    app: {
      nav: { organisations: "Organisations" },
      organisations: {
        title: "Your organisations",
        description: "Choose the organisation to work in.",
        label: "Organisations",
        switcher: "Organisation",
        role: { owner: "Owner", member: "Member" },
        add: "New organisation",
        empty: "You do not belong to an organisation yet.",
        new: {
          title: "New organisation",
          description: "You become its owner. Notes belong to it.",
          name: "Name",
          placeholder: "Acme",
          submit: "Create",
          cancel: "Cancel",
        },
        home: {
          title: "Notes",
          signedIn: "Signed in as {name}, in {organisation}.",
        },
      },
    },
  },
  fr: {
    app: {
      nav: { organisations: "Organisations" },
      organisations: {
        title: "Vos organisations",
        description: "Choisissez l'organisation dans laquelle travailler.",
        label: "Organisations",
        switcher: "Organisation",
        role: { owner: "Propriétaire", member: "Membre" },
        add: "Nouvelle organisation",
        empty: "Vous n'appartenez à aucune organisation pour le moment.",
        new: {
          title: "Nouvelle organisation",
          description:
            "Vous en devenez le propriétaire. Les notes lui appartiennent.",
          name: "Nom",
          placeholder: "Acme",
          submit: "Créer",
          cancel: "Annuler",
        },
        home: {
          title: "Notes",
          signedIn: "Connecté en tant que {name}, dans {organisation}.",
        },
      },
    },
  },
};
