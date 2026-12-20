/* =============================================================
   App — interface de l'application Centre Eden Bingerville
   ============================================================= */
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const labels = {
    enseignement: "Enseignement biblique",
    pensee: "Pensée du jour",
    citation: "Citation",
    annonce: "Annonce"
  };

  let current = "all";
  let authMode = "login";
  let pendingAdmin = false;
  let cache = [];

  /* ---------- utilitaires ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function setStatus(el, msg, kind) {
    el.textContent = msg || "";
    el.className = "status" + (kind ? " " + kind : "");
  }
  function fmtDate(p) {
    if (p.date) return p.date;
    if (p.created_at) {
      try { return new Date(p.created_at).toLocaleDateString("fr-FR"); } catch (e) { return ""; }
    }
    return "";
  }

  /* ---------- rendu des cartes ---------- */
  function mediaHTML(p) {
    if (!p.media_url) return "";
    const url = esc(p.media_url);
    if (p.media_type === "image") return '<img class="card-media" src="' + url + '" alt="" loading="lazy">';
    if (p.media_type === "audio") return '<audio class="card-media" controls preload="metadata" src="' + url + '"></audio>';
    if (p.media_type === "video") return '<video class="card-media" controls preload="metadata" src="' + url + '"></video>';
    return "";
  }

  function cardHTML(p) {
    const canDelete = Store.getMode() !== "supabase" || Store.isStaff();
    const meta = p.reference || fmtDate(p) || "Centre Eden";
    return '<article class="card">' +
      '<div class="tag">' + esc(labels[p.type] || p.type) + "</div>" +
      "<h3>" + esc(p.title) + "</h3>" +
      mediaHTML(p) +
      "<p>" + esc(p.body) + "</p>" +
      '<div class="meta"><span>' + esc(meta) + "</span>" +
      '<span class="card-actions">' +
      '<button class="link" type="button" data-share="' + esc(p.id) + '">Partager ↗</button>' +
      (canDelete ? '<button class="del" type="button" data-del="' + esc(p.id) + '">Supprimer</button>' : "") +
      "</span></div></article>";
  }

  async function render() {
    try {
      cache = await Store.listPosts();
    } catch (err) {
      cache = [];
      $("modeNotice").textContent = "Erreur de chargement des publications : " + (err.message || err);
    }
    const list = cache.filter(function (p) { return current === "all" || p.type === current; });
    $("cards").innerHTML = list.map(cardHTML).join("") ||
      "<p>Aucune publication dans cette rubrique.</p>";
  }

  function syncTabs() {
    document.querySelectorAll(".tab[data-filter]").forEach(function (x) {
      x.classList.toggle("active", x.dataset.filter === current);
    });
  }

  /* ---------- en-tête / session ---------- */
  function refreshHeader() {
    const s = Store.getSession();
    const chip = $("userChip");
    if (s) {
      chip.hidden = false;
      const p = Store.getProfile();
      let label = (p && p.email) || (s.user && s.user.email) || "";
      if (p && (p.role === "admin" || p.role === "pasteur")) label += " · " + p.role;
      $("userEmail").textContent = label;
      $("authBtn").hidden = true;
    } else {
      chip.hidden = true;
      $("authBtn").hidden = false;
    }
  }

  /* ---------- modales ---------- */
  function openAuth() { $("authModal").classList.add("show"); }
  function closeAuth() { $("authModal").classList.remove("show"); }
  function openPub() { $("admin").classList.add("show"); }
  function closePub() { $("admin").classList.remove("show"); }

  function updateAuthUI() {
    document.querySelectorAll("[data-auth]").forEach(function (x) {
      x.classList.toggle("active", x.dataset.auth === authMode);
    });
    $("authTitle").textContent = authMode === "login" ? "Connexion" : "Créer un compte";
    $("authSubmit").textContent = authMode === "login" ? "Se connecter" : "Créer mon compte";
    $("nameField").hidden = authMode !== "signup";
    $("authPassword").autocomplete = authMode === "login" ? "current-password" : "new-password";
    $("authNotice").textContent = Store.getMode() === "supabase"
      ? "Compte sécurisé par Supabase. Seuls les rôles admin et pasteur peuvent publier."
      : "Mode démo actif : la connexion sera disponible une fois Supabase configuré (voir README.md).";
    setStatus($("authStatus"));
  }

  function tryOpenAdmin() {
    if (Store.getMode() !== "supabase") { openPub(); return; }
    if (!Store.getSession()) {
      pendingAdmin = true;
      updateAuthUI();
      openAuth();
      setStatus($("authStatus"), "Connectez-vous pour accéder à l'espace administration.");
      return;
    }
    if (!Store.isStaff()) {
      updateAuthUI();
      openAuth();
      setStatus($("authStatus"), "Votre compte n'a pas encore les droits de publication. Faites passer votre rôle à « admin » ou « pasteur » (voir README.md).", "err");
      return;
    }
    openPub();
  }

  /* ---------- partage ---------- */
  function sharePost(p) {
    const text = p.title + "\n" + p.body + (p.reference ? "\n" + p.reference : "");
    if (navigator.share) {
      navigator.share({ title: p.title, text: text }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(function () {
        alert("Texte copié pour le partage.");
      }).catch(function () { alert(text); });
    } else {
      alert(text);
    }
  }

  /* ---------- événements ---------- */
  function wire() {
    document.querySelectorAll(".tab[data-filter]").forEach(function (b) {
      b.addEventListener("click", function () {
        current = b.dataset.filter;
        syncTabs();
        render();
      });
    });

    $("cards").addEventListener("click", function (e) {
      const del = e.target.closest("[data-del]");
      if (del) {
        if (!confirm("Supprimer définitivement cette publication ?")) return;
        const id = del.getAttribute("data-del");
        const post = cache.find(function (p) { return String(p.id) === String(id); });
        Store.deletePost(id, post && post.media_url)
          .then(render)
          .catch(function (err) { alert(err.message || err); });
        return;
      }
      const share = e.target.closest("[data-share]");
      if (share) {
        const id = share.getAttribute("data-share");
        const post = cache.find(function (p) { return String(p.id) === String(id); });
        if (post) sharePost(post);
      }
    });

    $("authBtn").addEventListener("click", function () {
      authMode = "login";
      updateAuthUI();
      openAuth();
    });
    $("authClose").addEventListener("click", closeAuth);
    document.querySelectorAll("[data-auth]").forEach(function (b) {
      b.addEventListener("click", function () {
        authMode = b.dataset.auth;
        updateAuthUI();
      });
    });

    $("authForm").addEventListener("submit", async function (e) {
      e.preventDefault();
      const btn = $("authSubmit");
      btn.disabled = true;
      setStatus($("authStatus"), authMode === "login" ? "Connexion en cours…" : "Création du compte…");
      try {
        if (authMode === "login") {
          await Store.signIn($("authEmail").value.trim(), $("authPassword").value);
          setStatus($("authStatus"), "Connexion réussie.", "ok");
          closeAuth();
          refreshHeader();
          if (pendingAdmin) { pendingAdmin = false; tryOpenAdmin(); }
        } else {
          const res = await Store.signUp(
            $("authEmail").value.trim(),
            $("authPassword").value,
            $("authName").value.trim()
          );
          if (res.needsConfirm) {
            setStatus($("authStatus"), "Compte créé ! Vérifiez votre boîte mail pour confirmer votre adresse, puis connectez-vous.", "ok");
          } else {
            setStatus($("authStatus"), "Compte créé et connecté.", "ok");
            closeAuth();
            refreshHeader();
          }
        }
      } catch (err) {
        setStatus($("authStatus"), (err && err.message) || String(err), "err");
      } finally {
        btn.disabled = false;
      }
    });

    $("signOutBtn").addEventListener("click", async function () {
      await Store.signOut();
      refreshHeader();
      render();
    });

    $("adminBtn").addEventListener("click", tryOpenAdmin);
    $("pubClose").addEventListener("click", closePub);

    $("pubForm").addEventListener("submit", async function (e) {
      e.preventDefault();
      const btn = $("pubSubmit");
      const file = $("media").files[0] || null;
      btn.disabled = true;
      setStatus($("pubStatus"), "Publication en cours…");
      try {
        const result = await Store.addPost({
          type: $("type").value,
          title: $("title").value,
          reference: $("reference").value,
          body: $("body").value,
          file: file
        });
        e.target.reset();
        let msg = "Publication enregistrée ✔";
        if (result && result.demo && result.mediaIgnored) msg = "Publication enregistrée en mode démo (les médias nécessitent Supabase).";
        setStatus($("pubStatus"), msg, "ok");
        current = "all";
        syncTabs();
        await render();
        setTimeout(closePub, 800);
      } catch (err) {
        setStatus($("pubStatus"), (err && err.message) || String(err), "err");
      } finally {
        btn.disabled = false;
      }
    });

    document.addEventListener("auth-change", function () {
      refreshHeader();
      render();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { closeAuth(); closePub(); }
    });
  }

  /* ---------- démarrage ---------- */
  (async function boot() {
    const mode = await Store.init();
    wire();
    updateAuthUI();
    refreshHeader();
    syncTabs();

    $("modeNotice").textContent = mode === "supabase"
      ? "Connecté à Supabase : les publications sont partagées avec tous les visiteurs et protégées par les règles de sécurité RLS."
      : "Mode démo : les publications sont enregistrées uniquement dans ce navigateur. Pour les comptes, les droits pasteur et les médias partagés, configurez Supabase — voir README.md.";

    $("pubNotice").textContent = mode === "supabase"
      ? "Espace réservé aux comptes admin et pasteur (authentification et RLS Supabase)."
      : "Mode démo local : aucune donnée ne quitte ce navigateur. Configurez Supabase pour l'espace pasteur réel — voir README.md.";

    await render();
  })();
})();
