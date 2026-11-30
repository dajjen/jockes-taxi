// Jockes Taxi — liten progressiv förbättring. Sidan fungerar helt utan JS.
(function () {
  "use strict";

  // Håll copyright-året aktuellt.
  var yr = document.getElementById("ar");
  if (yr) {
    yr.textContent = String(new Date().getFullYear());
  }

  // Mobilmeny. Menyn är en popover (popover + popovertarget i HTML:en), så
  // webbläsaren sköter själv öppna/stäng, Escape, klick utanför och aria-expanded
  // — även utan JS. Här finns bara det som inte går att uttrycka i HTML.
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("huvudmeny");
  if (toggle && nav) {
    // Knappens text följer menyns läge. Engelska sidorna har lang="en".
    var en = document.documentElement.lang === "en";
    var setLabel = function (open) {
      toggle.setAttribute("aria-label", open ? (en ? "Close menu" : "Stäng meny") : (en ? "Open menu" : "Öppna meny"));
    };
    if (typeof nav.showPopover === "function") {
      nav.addEventListener("toggle", function (e) {
        setLabel(e.newState === "open");
      });
      var stang = function () {
        if (nav.matches(":popover-open")) nav.hidePopover();
      };
      // Länkar till ankare på samma sida laddar inte om sidan — stäng menyn själv.
      nav.addEventListener("click", function (e) {
        if (e.target.closest("a")) stang();
      });
      // På desktop ligger menyn fast i headern; stäng om fönstret breddas dit.
      var desktop = window.matchMedia("(min-width: 53.75em)");
      if (desktop.addEventListener) desktop.addEventListener("change", stang);
    } else {
      // Äldre webbläsare utan popover: fäll ut/in med en klass i stället.
      var setOpen = function (open) {
        nav.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", String(open));
        setLabel(open);
      };
      setOpen(false);
      toggle.addEventListener("click", function () {
        setOpen(!nav.classList.contains("is-open"));
      });
      nav.addEventListener("click", function (e) {
        if (e.target.closest("a")) setOpen(false);
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && nav.classList.contains("is-open")) {
          setOpen(false);
          toggle.focus();
        }
      });
    }
  }

  // Tidsfälla mot spam: skicka med hur länge sidan varit öppen (ms). Botar postar
  // formuläret direkt; send-review.php kastar inskick som kommer inom 3 sekunder.
  var form = document.querySelector("form.review-form");
  if (form) {
    var start = Date.now();
    var tid = document.createElement("input");
    tid.type = "hidden";
    tid.name = "tid";
    form.appendChild(tid);
    form.addEventListener("submit", function () {
      tid.value = String(Date.now() - start);
    });
  }

  // Visa kvitto/felmeddelande efter att recensionsformuläret skickats.
  // send-review.php svarar med en redirect till ?tack=1 eller ?fel=<orsak>.
  var status = document.getElementById("form-status");
  if (status) {
    var fel = {
      validering: "Fyll i namn, betyg och recensionstext (högst 1 500 tecken) så skickar vi den.",
      epost: "E-postadressen ser inte giltig ut — kontrollera den eller lämna fältet tomt.",
      skick: "Något gick fel när recensionen skulle skickas. Försök gärna igen om en stund.",
      kort: "Skriv gärna lite mer om resan — minst 15 tecken.",
      mangd: "Vi har fått många recensioner på kort tid. Försök gärna igen lite senare.",
      metod: "Något gick fel. Försök igen."
    };
    var visa = function (typ, text) {
      status.textContent = text;
      status.classList.remove("ok", "err");
      status.classList.add(typ);
      status.hidden = false;
    };
    // Visar svaret som står i ?tack / ?fel. Returnerar "ok", "err" eller null (inget svar).
    var visaSvar = function (params) {
      if (params.has("tack")) {
        visa("ok", "Tack för din recension! Vi har tagit emot den.");
        return "ok";
      }
      if (params.has("fel")) {
        visa("err", fel[params.get("fel")] || "Något gick fel. Försök igen.");
        return "err";
      }
      return null;
    };

    // Utan JS (eller om fetch saknas) laddas sidan om med svaret i adressen.
    if (visaSvar(new URLSearchParams(window.location.search)) && window.history.replaceState) {
      // Städa bort statusen ur URL:en så den inte dyker upp igen vid omladdning.
      window.history.replaceState(null, "", window.location.pathname + "#recensera");
    }

    // Med JS skickas formuläret i bakgrunden, så att det man skrivit står kvar
    // om något går fel. Lyssnaren ovan har då redan fyllt i tidsfältet.
    if (form && window.fetch && window.FormData) {
      var knapp = form.querySelector('button[type="submit"]');
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (knapp) knapp.disabled = true;
        fetch(form.action, { method: "POST", body: new FormData(form) })
          .then(function (res) {
            var svar = visaSvar(new URL(res.url).searchParams);
            if (!svar) throw new Error("oväntat svar");
            if (svar === "ok") form.reset();
          })
          .catch(function () {
            visa("err", fel.skick);
          })
          .then(function () {
            if (knapp) knapp.disabled = false;
            status.scrollIntoView({ block: "nearest" });
          });
      });
    }
  }
})();
