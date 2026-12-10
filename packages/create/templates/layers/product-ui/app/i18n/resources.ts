// The app's words, one object per language: both languages hold the same keys
// (the typecheck follows `en`, and i18n.spec.ts compares the two).
export const resources = {
  en: {
    app: {
      name: "My product",
      home: {
        title: "Welcome",
        lead: "Sign in to see and add notes.",
        signedIn: "Signed in as {name}.",
        notes: "Notes",
        empty: "No notes yet.",
        by: "by {name}",
      },
      note: {
        label: "New note",
        placeholder: "What is on your mind?",
        add: "Add",
      },
      signIn: "Sign in",
      signOut: "Sign out",
      error: {
        title: "Something went wrong",
        notFound: "The requested page could not be found.",
        unexpected: "An unexpected error occurred.",
      },
    },
  },
  fr: {
    app: {
      name: "Mon produit",
      home: {
        title: "Bienvenue",
        lead: "Connectez-vous pour voir et ajouter des notes.",
        signedIn: "Connecté en tant que {name}.",
        notes: "Notes",
        empty: "Aucune note pour le moment.",
        by: "par {name}",
      },
      note: {
        label: "Nouvelle note",
        placeholder: "À quoi pensez-vous ?",
        add: "Ajouter",
      },
      signIn: "Se connecter",
      signOut: "Se déconnecter",
      error: {
        title: "Une erreur est survenue",
        notFound: "La page demandée est introuvable.",
        unexpected: "Une erreur inattendue s'est produite.",
      },
    },
  },
};
