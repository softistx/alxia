// The app's words, one object per language: both languages hold the same keys
// (the typecheck follows `en`, and i18n.spec.ts compares the two).
export const resources = {
  en: {
    app: {
      name: "My product",
      home: {
        title: "Home",
        signedIn: "Signed in as {name}.",
        notes: "Notes",
        empty: "No notes yet.",
        by: "by {name}",
      },
      public: {
        navigation: "Main navigation",
        tagline: "A starting point for your product.",
        legal: "Legal",
        terms: "Terms",
        privacy: "Privacy",
        rights: "© {year} {name}. All rights reserved.",
      },
      landing: {
        hero: {
          eyebrow: "Welcome",
          title: "Your product, ready to grow",
          description:
            "Sign in to capture notes, share them with your team and keep everything in one place.",
          start: "Get started",
          more: "See the benefits",
        },
        features: {
          title: "Why you will like it",
          description:
            "Three things the product does well. Replace them with yours.",
          items: {
            one: {
              title: "Fast by default",
              text: "Every screen answers at once and keeps your work safe.",
            },
            two: {
              title: "Made for teams",
              text: "Notes carry their author, so everyone knows who wrote what.",
            },
            three: {
              title: "Secure sign-in",
              text: "One account for all your apps, with no password to remember here.",
            },
          },
        },
      },
      auth: {
        home: "Home",
        description: "Continue to {name} with your account.",
        visual: {
          headline: "Welcome back",
          description: "One secure account opens everything you work on.",
          one: { title: "One account", text: "Sign in once, everywhere." },
          two: { title: "Instant access", text: "No password to type here." },
          three: {
            title: "Protected",
            text: "Your session stays sealed to your browser.",
          },
        },
      },
      legal: {
        placeholder: {
          title: "Placeholder text",
          text: "This page is a placeholder. Replace it with your own legal text before you launch.",
        },
        terms: {
          title: "Terms of service",
          body: "PLACEHOLDER: your terms of service go here.",
        },
        privacy: {
          title: "Privacy policy",
          body: "PLACEHOLDER: your privacy policy goes here.",
        },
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
        title: "Accueil",
        signedIn: "Connecté en tant que {name}.",
        notes: "Notes",
        empty: "Aucune note pour le moment.",
        by: "par {name}",
      },
      public: {
        navigation: "Navigation principale",
        tagline: "Un point de départ pour votre produit.",
        legal: "Légal",
        terms: "Conditions",
        privacy: "Confidentialité",
        rights: "© {year} {name}. Tous droits réservés.",
      },
      landing: {
        hero: {
          eyebrow: "Bienvenue",
          title: "Votre produit, prêt à grandir",
          description:
            "Connectez-vous pour prendre des notes, les partager avec votre équipe et tout garder au même endroit.",
          start: "Commencer",
          more: "Voir les avantages",
        },
        features: {
          title: "Pourquoi vous allez l'aimer",
          description:
            "Trois choses que le produit fait bien. Remplacez-les par les vôtres.",
          items: {
            one: {
              title: "Rapide par défaut",
              text: "Chaque écran répond aussitôt et protège votre travail.",
            },
            two: {
              title: "Pensé pour les équipes",
              text: "Les notes portent leur auteur : chacun sait qui a écrit quoi.",
            },
            three: {
              title: "Connexion sécurisée",
              text: "Un seul compte pour toutes vos applications, sans mot de passe à retenir ici.",
            },
          },
        },
      },
      auth: {
        home: "Accueil",
        description: "Continuez vers {name} avec votre compte.",
        visual: {
          headline: "Heureux de vous revoir",
          description:
            "Un seul compte sécurisé ouvre tout ce sur quoi vous travaillez.",
          one: {
            title: "Un seul compte",
            text: "Connectez-vous une fois, partout.",
          },
          two: {
            title: "Accès immédiat",
            text: "Aucun mot de passe à saisir ici.",
          },
          three: {
            title: "Protégé",
            text: "Votre session reste scellée à votre navigateur.",
          },
        },
      },
      legal: {
        placeholder: {
          title: "Texte provisoire",
          text: "Cette page est un texte provisoire. Remplacez-la par votre propre texte juridique avant le lancement.",
        },
        terms: {
          title: "Conditions d'utilisation",
          body: "PROVISOIRE : vos conditions d'utilisation vont ici.",
        },
        privacy: {
          title: "Politique de confidentialité",
          body: "PROVISOIRE : votre politique de confidentialité va ici.",
        },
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
