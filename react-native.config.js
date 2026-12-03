// O Remote Config declara o Analytics como dependência obrigatória do npm, mas não o usa no
// Android. Fora da ligação nativa, ele não entra na APK (o app não mede uso pelo Firebase).
module.exports = {
  dependencies: {
    '@react-native-firebase/analytics': { platforms: { android: null } },
  },
};
