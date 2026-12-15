export const customerOffer = String.raw`async function customerOffer(originDB, key) {
  const form = document.querySelector('form')
  const view = document.querySelector('section')
  const message = document.querySelector('[role=status]')
  const requestId = location.hash.slice(1)
  let session
  let offer
  function report(text) { message.textContent = text }
  function clearSession() {
    session = undefined
    offer = undefined
    view.replaceChildren()
    form.hidden = false
    form.reset()
  }
  async function call(path, body) {
    const headers = { apikey: key, 'Content-Type': 'application/json' }
    if (session) headers.Authorization = 'Bearer ' + session
    const response = await fetch(originDB + path, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(16000) })
    if (!response.ok) {
      if (response.status === 401) clearSession()
      throw new Error('Controleer je inloggegevens en open de meest recente offertelink.')
    }
    const raw = await response.text()
    return raw ? JSON.parse(raw) : null
  }
  function add(tag, text) {
    const element = document.createElement(tag)
    element.textContent = text
    view.append(element)
    return element
  }
  function show() {
    view.replaceChildren()
    add('h2', offer.title)
    add('p', offer.reference)
    add('p', new Intl.NumberFormat('nl-NL', {style:'currency',currency:'EUR'}).format(offer.amount/100) + ' inclusief ' + offer.vat + '% btw')
    if (offer.notes) add('p', offer.notes)
    if (offer.deadline) add('p', 'Deadline · ' + offer.deadline)
    const labels = {quoted:'Ter beoordeling',accepted:'Geaccepteerd',cancelled:'Geannuleerd',in_progress:'In productie',completed:'Afgerond'}
    add('p', labels[offer.status] || offer.status)
    if (offer.status === 'quoted') for (const [decision,label] of [['accept','Offerte accepteren'],['decline','Offerte afwijzen']]) {
      add('button',label).onclick = async () => {
        if (!confirm(label + '?')) return
        view.querySelectorAll('button').forEach(button => button.disabled = true)
        try {
          offer = await call('/rest/v1/rpc/studio_customer_offer',{request_id:requestId,decision,seen_version:offer.version})
          report('Je keuze is opgeslagen.')
        } catch { report('Ververs de pagina en controleer de status voordat je het opnieuw probeert.') }
        if (offer) show()
      }
    }
    add('button','Uitloggen').onclick = () => {
      call('/auth/v1/logout?scope=local',{}).catch(()=>{})
      clearSession()
      report('Je bent uitgelogd.')
    }
  }
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(requestId)) {
    form.hidden = true
    report('Open de volledige link uit je offertebericht.')
    return
  }
  form.onsubmit = async event => {
    event.preventDefault()
    const submit = form.querySelector('button')
    submit.disabled = true
    try {
      const result = await call('/auth/v1/token?grant_type=password',Object.fromEntries(new FormData(form)))
      session = result.access_token
      offer = await call('/rest/v1/rpc/studio_customer_offer',{request_id:requestId})
      form.reset()
      form.hidden = true
      report('')
      show()
    } catch (error) { clearSession(); report(error.message) }
    finally { submit.disabled = false }
  }
  window.addEventListener('pagehide',clearSession)
}`
export const offerPage = `<!doctype html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Je offerte · METANOIA</title><style>*{box-sizing:border-box}body{margin:0;background:#f7f3ed;color:#341e29;font:16px/1.5 system-ui}main{max-width:38rem;margin:10vh auto;padding:2rem;background:#fffdf9;border-top:5px solid #772c46}h1,h2{font-family:Georgia,serif}label,input{display:block;width:100%;margin-bottom:.75rem}input,button{padding:.75rem;font:inherit;border:1px solid #ab939a;border-radius:6px}button{background:#62283e;color:white;cursor:pointer;margin:0 .4rem .5rem 0}section p{white-space:pre-wrap;overflow-wrap:anywhere}</style><main><small>METANOIA. / KLANTENPORTAAL</small><h1>Je offerte</h1><form><label>E-mailadres<input type="email" name="email" autocomplete="username" required></label><label>Wachtwoord<input type="password" name="password" autocomplete="current-password" required></label><button>Inloggen</button></form><section></section><p role="status"></p></main><script src="/offer.js" defer></script></html>`
