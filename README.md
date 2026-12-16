# Patio · Red de planes universitarios (proyecto académico)

Patio es una red social de planes para estudiantes de la Universidad de Granada: un tablón donde descubrir eventos de la ciudad y planes de otros estudiantes, filtrar por campus y apuntarse. La desarrollé como trabajo de universidad: es un proyecto independiente, no un producto de Zaguán.

> **Estado: versión demo congelada (1.0).** No es un servicio activo. La web [zaguanpatio.com](https://zaguanpatio.com) funciona en modo de solo lectura: el registro y el inicio de sesión están cerrados, y las publicaciones de la comunidad y los anuncios son de ejemplo.

## Qué incluye

- **Feed de planes** que mezcla eventos reales de Granada con planes de estudiantes, con filtro por los cinco campus (Fuentenueva, Cartuja, Centro, PTS y Aynadamar).
- **Búsqueda local sin APIs de pago**: sinónimos de jerga universitaria («birras» → cañas, bares, Pedro Antonio), tolerancia a erratas con distancia de Levenshtein y atajos `/` y `Cmd/Ctrl+K`.
- **Planes privados** con código de invitación y **«Me apunto»** con recuento de asistentes.
- **Pasaporte de eventos**: sellos por cada plan al que se asiste.
- **Avatares de pato** en lugar de fotos, para no exponer la cara de nadie.
- **Smart embeds**: tarjetas automáticas para enlaces de Playtomic, Spotify, Instagram, Google Maps y otros.
- **Moderación** básica: reportes y ocultado de publicaciones.
- **Interfaz** con efecto cristal y barra de navegación flotante, adaptada a móvil y escritorio.

## Stack

- React Native 0.86 + Expo SDK 57, en TypeScript.
- Web con React Native Web, desplegada en Vercel como SPA.
- Firebase: Cloud Firestore y Firebase Auth (Google, Apple y correo).
- AsyncStorage para funcionar en local primero y sin conexión.
- EAS Build para las compilaciones de iOS.

## Arquitectura en breve

- `src/screens/`: pantallas principales (feed, planes, perfil, onboarding).
- `src/components/`: tarjetas de plan y de evento, modales, barra de navegación.
- `src/services/`: acceso a Firestore (planes, eventos) y lógica local de planes.
- `src/utils/`: búsqueda semántica local y detección de smart embeds.
- `src/config/demo.ts`: interruptor `DEMO_MODE` que cierra el acceso y muestra los avisos de demo.
- `public/`: plantilla HTML, página legal y `robots.txt`.

### Relación con Zaguán

Patio es un proyecto universitario independiente y no es un producto de Zaguán. Para que la demo tenga datos reales, por debajo reutiliza la infraestructura y la agenda de eventos de Zaguán, de la que su autor es cofundador. Las reglas de seguridad de ese backend se gestionan en Zaguán, no en este repositorio.

## Ejecutarlo en local

```bash
npm install
npm run web
```

Se abre en `http://localhost:8081`. Para móvil: `npm start` y escanear el QR con Expo Go.

El script `scripts/seed-patio-posts.js` carga las publicaciones de ejemplo en Firestore. Necesita una cuenta de servicio con permisos de administrador, indicada con la variable de entorno `GOOGLE_APPLICATION_CREDENTIALS`.

## Licencia

MIT. Ver [LICENSE](LICENSE).
