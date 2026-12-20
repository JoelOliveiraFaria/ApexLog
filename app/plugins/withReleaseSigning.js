const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = 'APEXLOG_KEYSTORE_PATH';

const RELEASE_SIGNING_CONFIG = `
        release {
            // Keystore de release do ApexLog (fora do Git). As 4 propriedades vêm de
            // ~/.gradle/gradle.properties; se faltarem, a build de release usa a chave de debug.
            if (project.hasProperty('APEXLOG_KEYSTORE_PATH')) {
                storeFile file(project.property('APEXLOG_KEYSTORE_PATH'))
                storePassword project.property('APEXLOG_KEYSTORE_PASSWORD')
                keyAlias project.property('APEXLOG_KEY_ALIAS')
                keyPassword project.property('APEXLOG_KEY_PASSWORD')
            }
        }`;

/**
 * Assina a APK de release com a keystore do utilizador quando as propriedades Gradle
 * APEXLOG_KEYSTORE_PATH, APEXLOG_KEYSTORE_PASSWORD, APEXLOG_KEY_ALIAS e APEXLOG_KEY_PASSWORD
 * existem (em ~/.gradle/gradle.properties, fora do repositório); caso contrário, mantém a chave de
 * debug do template para a build não falhar. A pasta android/ é gerada, por isso a edição vive aqui.
 */
module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (contents.includes(MARKER)) return cfg; // já aplicado

    // 1) buildTypes.release passa a usar a assinatura de release quando as propriedades existem.
    const releaseUse = /(\/\/ see https:\/\/reactnative\.dev\/docs\/signed-apk-android\.\s*)signingConfig signingConfigs\.debug/;
    if (!releaseUse.test(contents)) {
      console.warn('[withReleaseSigning] Não encontrei o bloco buildTypes.release; a APK fica assinada com a chave de debug.');
      return cfg;
    }
    contents = contents.replace(
      releaseUse,
      `$1signingConfig project.hasProperty('APEXLOG_KEYSTORE_PATH') ? signingConfigs.release : signingConfigs.debug`
    );

    // 2) define signingConfigs.release.
    if (!/signingConfigs \{/.test(contents)) {
      console.warn('[withReleaseSigning] Não encontrei o bloco signingConfigs; a APK fica assinada com a chave de debug.');
      return cfg;
    }
    contents = contents.replace(/signingConfigs \{/, `signingConfigs {${RELEASE_SIGNING_CONFIG}`);

    cfg.modResults.contents = contents;
    return cfg;
  });
};
