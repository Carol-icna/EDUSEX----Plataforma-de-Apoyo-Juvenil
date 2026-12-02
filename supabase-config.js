
// ==========================================
// EDUSEX - CONEXIÓN CON SUPABASE
// ==========================================

// Datos del proyecto
const SUPABASE_URL = "https://msbzjrdpceynleanopyb.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_YUpWmukgDh9Vh5hYosc7oQ_Oz4F7EDQ";

// ==========================================
// CREAR CONEXIÓN
// ==========================================

if (!window.supabase) {
    console.error(
        "EDUSEX: No se encontró la librería de Supabase. Verifica que el script de Supabase se cargue antes de este archivo."
    );
} else {
    window.edusexSupabase = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_ANON_KEY
    );

    console.log("EDUSEX: Conexión con Supabase inicializada correctamente.");
}
