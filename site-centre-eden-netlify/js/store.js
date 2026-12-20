/* =============================================================
   Store — couche de données de l'application
   • Mode "supabase" : comptes, rôles et publications partagés
     (nécessite js/config.js renseigné + sql/schema.sql exécuté)
   • Mode "démo"     : fonctionnement local d'origine (localStorage)
   ============================================================= */
window.Store = (function () {
  const DEMO_KEY = "edenPosts";
  const SEED = [
    { id: "seed-1", type: "enseignement", title: "Découvrir et accomplir sa destinée", reference: "Éphésiens 2:10", body: "Comprendre que Dieu nous appelle à marcher dans les œuvres qu'il a préparées pour nous. Un enseignement à approfondir avec la communauté.", date: "À découvrir" },
    { id: "seed-2", type: "pensee", title: "Dieu renouvelle tes forces", reference: "Ésaïe 40:31", body: "Même lorsque le chemin semble long, garde confiance : celui qui espère en l'Éternel renouvelle ses forces.", date: "Aujourd'hui" },
    { id: "seed-3", type: "citation", title: "Une parole pour fortifier ta foi", reference: "Hébreux 11:1", body: "La foi nous apprend à avancer avec confiance, même lorsque nous ne voyons pas encore toute la route.", date: "À méditer" },
    { id: "seed-4", type: "annonce", title: "Restons connectés à la vie de l'église", reference: "", body: "Retrouvez prochainement ici les horaires des cultes, les temps de prière et les rendez-vous du Centre Eden.", date: "Centre Eden" }
  ];

  let mode = "demo";
  let client = null;
  let session = null;
  let profile = null;

  /* ---------- mode démo (localStorage) ---------- */
  function demoPosts() {
    let list = null;
    try { list = JSON.parse(localStorage.getItem(DEMO_KEY) || "null"); } catch (e) { list = null; }
    if (!Array.isArray(list)) list = SEED.map(function (p) { return Object.assign({}, p); });
    list.forEach(function (p, i) {
      if (!p.id) p.id = "local-" + i + "-" + String(p.title || "").slice(0, 20);
    });
    return list;
  }
  function saveDemo(list) { localStorage.setItem(DEMO_KEY, JSON.stringify(list)); }

  /* ---------- session / profil ---------- */
  function isStaff() {
    return !!(profile && (profile.role === "admin" || profile.role === "pasteur"));
  }
  async function loadProfile() {
    profile = null;
    if (!client || !session) return null;
    try {
      const res = await client.from("profiles")
        .select("id, full_name, email, role")
        .eq("id", session.user.id)
        .maybeSingle();
      if (!res.error) profile = res.data || null;
    } catch (e) { profile = null; }
    return profile;
  }

  /* ---------- initialisation ---------- */
  async function init() {
    const cfg = window.EDEN_CONFIG || {};
    if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
      try {
        const mod = await import("https://esm.sh/@supabase/supabase-js@2");
        client = mod.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
        mode = "supabase";
        const res = await client.auth.getSession();
        session = res.data.session || null;
        if (session) await loadProfile();
        client.auth.onAuthStateChange(async function (_evt, s) {
          session = s;
          await loadProfile();
          document.dispatchEvent(new CustomEvent("auth-change"));
        });
      } catch (err) {
        console.warn("[Eden] Supabase injoignable — retour en mode démo.", err);
        client = null;
        mode = "demo";
      }
    }
    return mode;
  }

  /* ---------- publications ---------- */
  async function listPosts() {
    if (mode !== "supabase") return demoPosts();
    const res = await client.from("posts")
      .select("*")
      .order("created_at", { ascending: false });
    if (res.error) throw res.error;
    return res.data || [];
  }

  async function addPost(input) {
    const type = input.type;
    const title = String(input.title || "").trim();
    const reference = String(input.reference || "").trim();
    const body = String(input.body || "").trim();
    const file = input.file || null;
    if (!title || !body) throw new Error("Le titre et le contenu sont obligatoires.");

    if (mode !== "supabase") {
      const list = demoPosts();
      list.unshift({
        id: "local-" + Date.now(),
        type: type, title: title, reference: reference, body: body,
        date: new Date().toLocaleDateString("fr-FR")
      });
      saveDemo(list);
      return { demo: true, mediaIgnored: !!file };
    }
    if (!session) throw new Error("Connexion requise.");
    if (!isStaff()) throw new Error("Droits de publication insuffisants (compte admin ou pasteur requis).");

    let media_url = null;
    let media_type = null;
    if (file) {
      const kind = /^image\//.test(file.type) ? "image"
        : /^audio\//.test(file.type) ? "audio"
        : /^video\//.test(file.type) ? "video" : null;
      if (!kind) throw new Error("Format non pris en charge : image, audio ou vidéo uniquement.");
      if (file.size > 50 * 1024 * 1024) throw new Error("Fichier trop volumineux (50 Mo maximum).");
      const safeName = String(file.name || "media").replace(/[^\w.\-]+/g, "_");
      const path = type + "/" + Date.now() + "-" + safeName;
      const up = await client.storage.from("medias").upload(path, file, { upsert: false });
      if (up.error) throw up.error;
      media_url = client.storage.from("medias").getPublicUrl(path).data.publicUrl;
      media_type = kind;
    }

    const ins = await client.from("posts").insert({
      author_id: session.user.id,
      type: type, title: title,
      reference: reference || null,
      body: body,
      media_url: media_url,
      media_type: media_type
    }).select().single();
    if (ins.error) throw ins.error;
    return ins.data;
  }

  async function deletePost(id, mediaUrl) {
    if (mode !== "supabase") {
      saveDemo(demoPosts().filter(function (p) { return String(p.id) !== String(id); }));
      return;
    }
    if (!isStaff()) throw new Error("Droits insuffisants.");
    const res = await client.from("posts").delete().eq("id", id);
    if (res.error) throw res.error;
    if (mediaUrl) {
      const marker = "/medias/";
      const idx = String(mediaUrl).indexOf(marker);
      if (idx !== -1) {
        try {
          const path = decodeURIComponent(String(mediaUrl).slice(idx + marker.length));
          await client.storage.from("medias").remove([path]);
        } catch (e) { /* suppression du fichier best-effort */ }
      }
    }
  }

  /* ---------- comptes ---------- */
  async function signIn(email, password) {
    if (mode !== "supabase") throw new Error("Mode démo : renseignez js/config.js pour activer la connexion Supabase.");
    const res = await client.auth.signInWithPassword({ email: email, password: password });
    if (res.error) throw res.error;
    session = res.data.session;
    await loadProfile();
    document.dispatchEvent(new CustomEvent("auth-change"));
    return profile;
  }

  async function signUp(email, password, fullName) {
    if (mode !== "supabase") throw new Error("Mode démo : renseignez js/config.js pour activer la création de comptes.");
    const res = await client.auth.signUp({
      email: email,
      password: password,
      options: { data: { full_name: fullName || "" } }
    });
    if (res.error) throw res.error;
    session = res.data.session || null;
    if (session) await loadProfile();
    document.dispatchEvent(new CustomEvent("auth-change"));
    return { needsConfirm: !session, session: session };
  }

  async function signOut() {
    if (client) { try { await client.auth.signOut(); } catch (e) { /* rien */ } }
    session = null;
    profile = null;
    document.dispatchEvent(new CustomEvent("auth-change"));
  }

  return {
    init: init,
    getMode: function () { return mode; },
    getSession: function () { return session; },
    getProfile: function () { return profile; },
    isStaff: isStaff,
    listPosts: listPosts,
    addPost: addPost,
    deletePost: deletePost,
    signIn: signIn,
    signUp: signUp,
    signOut: signOut
  };
})();
