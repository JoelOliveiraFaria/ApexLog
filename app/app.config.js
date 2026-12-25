/**
 * Junta ao app.json a chave do Google Maps, lida de `GOOGLE_MAPS_API_KEY` no ficheiro `.env` (fora do Git).
 * Depois de criar ou mudar a chave é preciso `npx expo prebuild --platform android`.
 */
module.exports = ({ config }) => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();

  return {
    ...config,
    // A app só abre o mapa da Google se houver chave; sem ela usa o desenho próprio do percurso.
    extra: { ...config.extra, googleMaps: Boolean(apiKey) },
    plugins: [
      ...(config.plugins ?? []),
      // Sem nenhum valor no manifesto o SDK da Google fecha a app; com um inválido só fica em branco.
      ['react-native-maps', { androidGoogleMapsApiKey: apiKey || 'SEM_CHAVE' }],
    ],
  };
};
