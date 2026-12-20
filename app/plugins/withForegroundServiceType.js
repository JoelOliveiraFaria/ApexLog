const { withAndroidManifest } = require('expo/config-plugins');

const SERVICE_NAME = 'com.asterinet.react.bgactions.RNBackgroundActionsTask';

/**
 * Declara `foregroundServiceType="connectedDevice|location"` no serviço de gravação em segundo plano
 * (react-native-background-actions). A biblioteca declara o serviço sem tipo, e a partir do
 * Android 14 `startForeground(..., connectedDevice)` rebenta se o manifesto não o declarar.
 * Como a pasta android/ é gerada (e apagada por `expo prebuild --clean`), a edição tem de
 * viver aqui, num config plugin, e não à mão no AndroidManifest.xml.
 */
module.exports = function withForegroundServiceType(config) {
  return withAndroidManifest(config, (cfg) => {
    const application = cfg.modResults.manifest.application[0];
    application.service = application.service || [];

    let service = application.service.find((s) => s.$['android:name'] === SERVICE_NAME);
    if (!service) {
      service = { $: { 'android:name': SERVICE_NAME } };
      application.service.push(service);
    }
    // "localização" para o GPS da viagem continuar com o ecrã bloqueado; o serviço só pede este tipo
    // em tempo de execução quando a permissão de localização está concedida.
    service.$['android:foregroundServiceType'] = 'connectedDevice|location';

    return cfg;
  });
};
