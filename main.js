// Jockes Taxi — liten progressiv förbättring. Sidan fungerar helt utan JS.
(function () {
  "use strict";

  // Håll copyright-året aktuellt.
  var yr = document.getElementById("ar");
  if (yr) {
    yr.textContent = String(new Date().getFullYear());
  }

  // Engelska sidan (/en/) har lang="en" — då ska även knapptexterna vara på engelska.
  var en = document.documentElement.lang === "en";

  // Mobilmeny: hamburgar-knappen fäller ut/in navigeringen.
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("huvudmeny");
  if (toggle && nav) {
    var setOpen = function (open) {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? (en ? "Close menu" : "Stäng meny") : (en ? "Open menu" : "Öppna meny"));
    };
    toggle.addEventListener("click", function () {
      setOpen(!nav.classList.contains("is-open"));
    });
    // Stäng när man valt en länk eller trycker Escape.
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
  // send-review.php skickar tillbaka besökaren med ?tack=1 eller ?fel=<orsak>.
  var status = document.getElementById("form-status");
  if (status) {
    var params = new URLSearchParams(window.location.search);
    var fel = {
      validering: "Fyll i namn, betyg och recensionstext (högst 1 500 tecken) så skickar vi den.",
      epost: "E-postadressen ser inte giltig ut — kontrollera den eller lämna fältet tomt.",
      skick: "Något gick fel när recensionen skulle skickas. Försök gärna igen om en stund.",
      kort: "Skriv gärna lite mer om resan — minst 15 tecken.",
      mangd: "Vi har fått många recensioner på kort tid. Försök gärna igen lite senare.",
      metod: "Något gick fel. Försök igen."
    };

    if (params.has("tack")) {
      status.textContent = "Tack för din recension! Vi har tagit emot den.";
      status.classList.add("ok");
      status.hidden = false;
    } else if (params.has("fel")) {
      status.textContent = fel[params.get("fel")] || "Något gick fel. Försök igen.";
      status.classList.add("err");
      status.hidden = false;
    }

    // Städa bort statusen ur URL:en så den inte dyker upp igen vid omladdning.
    if (!status.hidden && window.history.replaceState) {
      window.history.replaceState(null, "", window.location.pathname + "#recensera");
    }
  }
})();
