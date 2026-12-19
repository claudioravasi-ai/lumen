/* LUMEN · datos de conexión a Firebase.
   Mientras esté en null, LUMEN funciona solo en este equipo (sin nube).
   Para activarla, reemplazar null por el objeto que da Firebase al registrar la app web, por ejemplo:
   var LUMEN_NUBE_CONFIG = { apiKey: "…", authDomain: "lumen-hru.firebaseapp.com", projectId: "lumen-hru", storageBucket: "…", messagingSenderId: "…", appId: "…" };
   Estos datos no son secretos: la protección la dan las reglas de seguridad (firestore.rules). */
var LUMEN_NUBE_CONFIG = {
  apiKey: "AIzaSyDGPcIK4A4f-W_VA5rPR8ij5WvXcOEBzdM",
  authDomain: "lumen-hru.firebaseapp.com",
  projectId: "lumen-hru",
  storageBucket: "lumen-hru.firebasestorage.app",
  messagingSenderId: "457545987645",
  appId: "1:457545987645:web:c6383b4c24c7ad9f535c54"
};
