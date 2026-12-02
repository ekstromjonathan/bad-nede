"use strict";

(function (root) {
  function osloDato(now) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Oslo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const verdi = (type) => parts.find((del) => del.type === type).value;
    return verdi("year") + "-" + verdi("month") + "-" + verdi("day");
  }

  function erIsoDato(verdi) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(verdi)) return false;
    const [ar, maned, dag] = verdi.split("-").map(Number);
    const utc = new Date(Date.UTC(ar, maned - 1, dag));
    return utc.getUTCFullYear() === ar && utc.getUTCMonth() === maned - 1 && utc.getUTCDate() === dag;
  }

  function velgDato(search, now) {
    const params = new URLSearchParams(search.charAt(0) === "?" ? search.slice(1) : search);
    const mock = params.get("dato");
    if (mock && erIsoDato(mock)) return { dato: mock, forhandsvisning: true };
    return { dato: osloDato(now), forhandsvisning: false };
  }

  function dagerMellom(fra, til) {
    const ms = Date.parse(til + "T00:00:00Z") - Date.parse(fra + "T00:00:00Z");
    return Math.round(ms / 86400000);
  }

  function kortDato(iso) {
    const [, maned, dag] = iso.split("-");
    return Number(dag) + "." + Number(maned);
  }

  function dagNavn(dag) {
    return dag.ukedag + " " + kortDato(dag.dato);
  }

  function nedtellingTekst(dagerIgjen, kortFrist) {
    if (dagerIgjen > 1) return dagerIgjen + " dager til " + kortFrist;
    if (dagerIgjen === 1) return "1 dag til " + kortFrist;
    if (dagerIgjen === 0) return "I dag er " + kortFrist;
    return kortFrist + " er passert";
  }

  function finnDag(dager, dato) {
    return dager.find((dag) => dag.dato === dato) || null;
  }

  function finnNeste(dager, dato) {
    return dager.find((dag) => dag.dato > dato) || null;
  }

  function normaliserStatus(status) {
    const kilde = status && typeof status === "object" ? status : {};
    const done = Array.isArray(kilde.done) ? kilde.done.filter((id) => typeof id === "string") : [];
    const oppdatert = typeof kilde.oppdatert === "string" ? kilde.oppdatert : "";
    return { done: done, oppdatert: oppdatert };
  }

  function fremdrift(dager, doneIds) {
    const done = new Set(doneIds);
    let total = 0;
    let ferdige = 0;
    dager.forEach((dag) => {
      dag.oppgaver.forEach((oppgave) => {
        total += 1;
        if (done.has(oppgave.id)) ferdige += 1;
      });
    });
    const prosent = total === 0 ? 0 : Math.round((ferdige / total) * 100);
    return { ferdige: ferdige, total: total, prosent: prosent };
  }

  function dagErFerdig(dag, doneSet) {
    return dag.oppgaver.length > 0 && dag.oppgaver.every((oppgave) => doneSet.has(oppgave.id));
  }

  function delTekst(tekst) {
    const kilde = String(tekst);
    const skille = kilde.indexOf("\n");
    if (skille === -1) return { tittel: kilde, detalj: "" };
    return { tittel: kilde.slice(0, skille), detalj: kilde.slice(skille + 1) };
  }

  function situasjon(plan, dato, doneIds) {
    const status = normaliserStatus({ done: doneIds });
    const tall = fremdrift(plan.dager, status.done);
    const igjen = dagerMellom(dato, plan.frist);
    return {
      dato: dato,
      idag: finnDag(plan.dager, dato),
      neste: finnNeste(plan.dager, dato),
      fremdrift: tall,
      dagerIgjen: igjen,
      nedtelling: nedtellingTekst(igjen, kortDato(plan.frist)),
    };
  }

  function visDato(iso) {
    if (!erIsoDato(iso)) return iso;
    const [ar, maned, dag] = iso.split("-");
    return Number(dag) + "." + Number(maned) + "." + ar;
  }

  root.BadPlan = {
    osloDato: osloDato,
    erIsoDato: erIsoDato,
    velgDato: velgDato,
    dagerMellom: dagerMellom,
    kortDato: kortDato,
    dagNavn: dagNavn,
    nedtellingTekst: nedtellingTekst,
    finnDag: finnDag,
    finnNeste: finnNeste,
    normaliserStatus: normaliserStatus,
    fremdrift: fremdrift,
    dagErFerdig: dagErFerdig,
    delTekst: delTekst,
    situasjon: situasjon,
    visDato: visDato,
  };

  if (!root.document) return;

  const doc = root.document;

  function el(tag, attrs) {
    const node = doc.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((nokkel) => {
        const verdi = attrs[nokkel];
        if (verdi == null || verdi === false) return;
        if (nokkel === "class") node.className = verdi;
        else if (nokkel === "text") node.textContent = verdi;
        else node.setAttribute(nokkel, verdi);
      });
    }
    for (let i = 2; i < arguments.length; i += 1) {
      const barn = arguments[i];
      if (barn) node.append(barn);
    }
    return node;
  }

  function fyllOppgaver(container, dag, doneSet, medDetalj) {
    if (!dag.oppgaver.length) {
      container.append(el("p", { class: "tom", text: "Ingen oppgaver." }));
      return;
    }
    const ferdige = dag.oppgaver.filter((oppgave) => doneSet.has(oppgave.id)).length;
    container.append(el("p", {
      class: "dag-tall",
      text: ferdige + " av " + dag.oppgaver.length + " ferdig",
    }));
    if (ferdige === dag.oppgaver.length) {
      container.append(el("p", { class: "alt-ferdig", text: "Alle oppgavene denne dagen er ferdige." }));
    }
    const liste = el("ul", { class: "oppgaver" });
    dag.oppgaver.forEach((oppgave) => {
      const ferdig = doneSet.has(oppgave.id);
      const del = delTekst(oppgave.tekst);
      const li = el("li", { class: ferdig ? "oppgave gjort" : "oppgave" });
      li.dataset.id = oppgave.id;
      li.append(el("span", {
        class: ferdig ? "tilstand gjort" : "tilstand apen",
        text: ferdig ? "Ferdig" : "Åpen",
      }));
      const tekst = el("div", { class: "oppgave-tekst" }, el("p", { class: "tittel", text: del.tittel }));
      if (medDetalj && del.detalj) tekst.append(el("p", { class: "detalj", text: del.detalj }));
      li.append(tekst);
      liste.append(li);
    });
    container.append(liste);
  }

  function fyllKort(container, dag, doneSet) {
    container.append(el("p", { class: "dag-navn", "data-dato": dag.dato, text: dagNavn(dag) }));
    if (dag.tørker) {
      container.append(el("p", { class: "merker" }, el("span", { class: "merke", text: "tørker" })));
    }
    if (dag.tørketid) container.append(el("p", { class: "torketid", text: dag.tørketid }));
    fyllOppgaver(container, dag, doneSet, false);
  }

  function fyllUtenDag(container, tekst, undertekst) {
    container.append(el("p", { class: "dag-navn", "data-dato": "", text: tekst }));
    if (undertekst) container.append(el("p", { text: undertekst }));
  }

  function fyllTidslinje(liste, plan, dato, doneSet) {
    plan.dager.forEach((dag) => {
      const klasser = ["dag"];
      const erIDag = dag.dato === dato;
      if (erIDag) klasser.push("idag");
      if (dag.tørker) klasser.push("torker");
      if (dagErFerdig(dag, doneSet)) klasser.push("ferdig");
      const li = el("li", {
        class: klasser.join(" "),
        id: "dag-" + dag.dato,
      });
      if (erIDag) li.setAttribute("aria-current", "date");
      const hode = el("div", { class: "dag-hode" });
      const overskrift = el("h3");
      overskrift.append(el("time", { datetime: dag.dato, text: dagNavn(dag) }));
      hode.append(overskrift);
      const merker = el("p", { class: "merker" });
      if (erIDag) merker.append(el("span", { class: "merke", text: "I dag" }));
      if (dag.tørker) merker.append(el("span", { class: "merke", text: "tørker" }));
      if (merker.childNodes.length) hode.append(merker);
      const artikkel = el("article", {}, hode);
      if (dag.tørketid) artikkel.append(el("p", { class: "torketid", text: dag.tørketid }));
      fyllOppgaver(artikkel, dag, doneSet, true);
      li.append(artikkel);
      liste.append(li);
    });
  }

  function vareListe(varer) {
    const liste = el("ul", { class: "kortliste" });
    varer.forEach((vare) => {
      liste.append(el(
        "li",
        {},
        el("p", { class: "tittel", text: vare.vare || vare.fag }),
        el("p", { class: "meta", text: (vare.status || vare.naar) + (vare.innen ? " · innen " + vare.innen : "") }),
        el("p", { text: vare.merknad || vare.hva }),
        vare.hjemme ? el("p", { class: "meta", text: vare.hjemme }) : null
      ));
    });
    return liste;
  }

  function fyllMer(container, plan) {
    const innkjop = el("details");
    innkjop.append(el("summary", { text: "Innkjøpsliste" }));
    innkjop.append(vareListe(plan.innkjop));
    if (plan.innkjopMerknad) innkjop.append(el("p", { text: plan.innkjopMerknad }));

    const fag = el("details");
    fag.append(el("summary", { text: "Fagfolk som må bookes" }));
    const fagListe = el("ul", { class: "kortliste" });
    plan.fagfolk.forEach((person) => {
      fagListe.append(el(
        "li",
        {},
        el("p", { class: "tittel", text: person.fag }),
        el("p", { class: "meta", text: person.naar + " · " + person.hjemme }),
        el("p", { text: person.hva })
      ));
    });
    fag.append(fagListe);
    if (plan.fagfolkMerknad) fag.append(el("p", { text: plan.fagfolkMerknad }));

    const sjekk = el("details");
    sjekk.append(el("summary", { text: "Sjekkpunkter" }));
    if (plan.sjekkCaption) sjekk.append(el("p", { text: plan.sjekkCaption }));
    const sjekkListe = el("ul", { class: "sjekkliste" });
    plan.sjekkpunkter.forEach((punkt) => {
      sjekkListe.append(el(
        "li",
        {},
        el("p", { class: "tittel", text: punkt.tekst }),
        el("p", { class: "meta", text: punkt.naar })
      ));
    });
    sjekk.append(sjekkListe);

    const spm = el("details");
    spm.append(el("summary", { text: "Åpne spørsmål" }));
    const ol = el("ol", { class: "sporsmal" });
    plan.sporsmal.forEach((sporsmal) => {
      ol.append(el("li", { text: sporsmal }));
    });
    spm.append(ol);

    container.replaceChildren(innkjop, fag, sjekk, spm);
  }

  function render(plan, status, valgt, statusFeil) {
    const normal = normaliserStatus(status);
    const bilde = situasjon(plan, valgt.dato, normal.done);
    const doneSet = new Set(normal.done);
    const forste = plan.dager[0];
    const siste = plan.dager[plan.dager.length - 1];

    const note = doc.getElementById("forhandsvisning");
    if (valgt.forhandsvisning) {
      const navn = bilde.idag ? dagNavn(bilde.idag) : kortDato(valgt.dato);
      note.hidden = false;
      note.textContent = "Forhåndsvisning av " + navn + ".";
    } else {
      note.hidden = true;
      note.textContent = "";
    }

    const frem = bilde.fremdrift;
    doc.getElementById("fremdrift-prosent").textContent = frem.prosent + " %";
    doc.getElementById("fremdrift-etikett").textContent = frem.ferdige + " av " + frem.total + " oppgaver";
    const stolpe = doc.getElementById("fremdrift");
    stolpe.hidden = false;
    stolpe.max = 100;
    stolpe.value = frem.prosent;
    doc.getElementById("nedtelling-tall").textContent = bilde.nedtelling;

    const iDag = doc.getElementById("i-dag");
    const iDagInnhold = doc.getElementById("i-dag-innhold");
    const nesteInnhold = doc.getElementById("neste-innhold");
    iDag.classList.toggle("idag", Boolean(bilde.idag));
    iDagInnhold.replaceChildren();
    nesteInnhold.replaceChildren();

    if (bilde.idag) {
      fyllKort(iDagInnhold, bilde.idag, doneSet);
    } else if (forste && valgt.dato < forste.dato) {
      fyllUtenDag(iDagInnhold, "Ingen arbeidsdag i planen i dag.", "Planen starter " + dagNavn(forste) + ".");
    } else if (siste && valgt.dato > siste.dato) {
      fyllUtenDag(iDagInnhold, "Planen er over.", "Siste dag var " + dagNavn(siste) + ".");
    } else {
      fyllUtenDag(iDagInnhold, "Ingen arbeidsdag i planen i dag.", "");
    }

    if (bilde.neste) fyllKort(nesteInnhold, bilde.neste, doneSet);
    else fyllUtenDag(nesteInnhold, "Ingen flere dager i planen.", "");

    const tidslinje = doc.getElementById("tidslinje");
    tidslinje.replaceChildren();
    fyllTidslinje(tidslinje, plan, valgt.dato, doneSet);
    fyllMer(doc.getElementById("mer"), plan);

    const oppdatert = doc.getElementById("oppdatert");
    if (statusFeil) {
      oppdatert.textContent = "Kunne ikke lese status.json. Ingen oppgaver er krysset av.";
    } else if (normal.oppdatert) {
      oppdatert.textContent = "Status oppdatert " + visDato(normal.oppdatert) + ".";
    } else {
      oppdatert.textContent = "";
    }
  }

  function visFeil(melding) {
    doc.getElementById("fremdrift-etikett").textContent = melding;
    doc.getElementById("nedtelling-tall").textContent = "–";
    const innhold = doc.getElementById("i-dag-innhold");
    innhold.replaceChildren(el("p", { text: melding }));
  }

  async function start() {
    const valgt = velgDato(root.location.search, new Date());
    let plan;
    try {
      const svar = await fetch("plan.json", { cache: "no-cache" });
      if (!svar.ok) throw new Error("plan");
      plan = await svar.json();
    } catch (feil) {
      visFeil("Kunne ikke laste plan.json.");
      return;
    }

    let status = { done: [], oppdatert: "" };
    let statusFeil = false;
    try {
      const svar = await fetch("status.json", { cache: "no-store" });
      if (!svar.ok) throw new Error("status");
      status = await svar.json();
    } catch (feil) {
      statusFeil = true;
    }

    render(plan, status, valgt, statusFeil);
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start);
  else start();
})(globalThis);
