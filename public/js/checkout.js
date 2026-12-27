import { api } from './api.js';
import { PLANS, getPlan, STORAGE_KEYS, storageGet, storageSet, SUPPORT_URL } from './config.js';
import { qs, qsa, escapeHtml, formatNumber, copyText, toast, withButtonBusy } from './ui.js';

const CHECK_ICON =
  '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const els = {
  chooseView: qs('#chooseView'),
  orderView: qs('#orderView'),
  chooseForm: qs('#chooseForm'),
  planOptions: qs('#planOptions'),
  emailInput: qs('#emailInput'),
  chooseError: qs('#chooseError'),
  createOrderBtn: qs('#createOrderBtn'),
  resumeOrderLink: qs('#resumeOrderLink'),
  summaryPlan: qs('#summaryPlan'),
  summaryLimit: qs('#summaryLimit'),
  summaryFeatures: qs('#summaryFeatures'),
  summaryPrice: qs('#summaryPrice'),
  recoverForm: qs('#recoverForm'),
  recoverOrderId: qs('#recoverOrderId'),
  recoverEmail: qs('#recoverEmail'),
  recoverBtn: qs('#recoverBtn'),
  recoverMessage: qs('#recoverMessage'),
  recoverResult: qs('#recoverResult'),
  recoveredLicense: qs('#recoveredLicense'),
  copyRecoveredBtn: qs('#copyRecoveredBtn'),
  recoverHint: qs('#recoverHint'),
  stepChoose: qs('#stepChoose'),
  stepPay: qs('#stepPay'),
  stepLicense: qs('#stepLicense'),
  orderEyebrow: qs('#orderEyebrow'),
  orderHeading: qs('#orderHeading'),
  orderSubheading: qs('#orderSubheading'),
  invoicePanel: qs('#invoicePanel'),
  successCard: qs('#successCard'),
  statusBadge: qs('#statusBadge'),
  statusText: qs('#statusText'),
  countdown: qs('#countdown'),
  amountSats: qs('#amountSats'),
  amountUsd: qs('#amountUsd'),
  btcRate: qs('#btcRate'),
  orderPlanLabel: qs('#orderPlanLabel'),
  qrSvg: qs('#qrSvg'),
  addressValue: qs('#addressValue'),
  satsValue: qs('#satsValue'),
  btcValue: qs('#btcValue'),
  invoiceMessage: qs('#invoiceMessage'),
  txBox: qs('#txBox'),
  txLink: qs('#txLink'),
  txConfirmations: qs('#txConfirmations'),
  checkNowBtn: qs('#checkNowBtn'),
  newOrderBtn: qs('#newOrderBtn'),
  successPlanName: qs('#successPlanName'),
  licenseValue: qs('#licenseValue'),
  copyLicenseBtn: qs('#copyLicenseBtn'),
  instructionsCard: qs('#instructionsCard'),
  instructionSats: qs('#instructionSats'),
  instructionAddress: qs('#instructionAddress'),
  instructionConfirmations: qs('#instructionConfirmations'),
  orderDetails: qs('#orderDetails'),
  supportLink: qs('#supportLink'),
};

const state = {
  config: null,
  planId: 'solo',
  order: null,
  pollTimer: null,
  countdownTimer: null,
  checking: false,
  qrUri: '',
};

function money(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '$—';
  return `$${n.toLocaleString('en-US', { maximumFractionDigits: n < 10 ? 4 : 2 })}`;
}

function requiredConfirmations() {
  return Number(state.config?.requiredConfirmations) || 1;
}

function setStep(active) {
  const steps = [
    [els.stepChoose, 1],
    [els.stepPay, 2],
    [els.stepLicense, 3],
  ];
  for (const [element, number] of steps) {
    if (!element) continue;
    element.classList.toggle('active', number === active);
    element.classList.toggle('done', number < active);
  }
}

function replaceUrlParams(changes) {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === undefined || value === '') url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

function renderPlanOptions() {
  els.planOptions.innerHTML = PLANS.map((plan) => {
    const selected = plan.id === state.planId;
    const badge = plan.id === 'agency' ? '<span class="mini-badge">Best value</span>' : '';
    return `<label class="plan-option ${selected ? 'selected' : ''} ${plan.id === 'agency' ? 'featured-plan' : ''}" data-plan="${plan.id}">
      <input type="radio" name="plan" value="${plan.id}" ${selected ? 'checked' : ''}>
      <span class="radio-mark" aria-hidden="true"></span>
      <span class="plan-option-top">
        <strong>${escapeHtml(plan.name)}${badge}</strong>
        <span class="plan-option-price">$${plan.priceUsd}<small>once</small></span>
      </span>
      <span class="plan-option-desc">${escapeHtml(plan.tagline)} · up to ${formatNumber(plan.pages)} pages per audit</span>
    </label>`;
  }).join('');
}

function updateSummary() {
  const plan = getPlan(state.planId) || PLANS[0];
  els.summaryPlan.textContent = plan.name;
  els.summaryLimit.textContent = `Up to ${formatNumber(plan.pages)} pages per audit`;
  els.summaryPrice.textContent = `$${plan.priceUsd}`;
  els.summaryFeatures.innerHTML = plan.features.map((feature) => `<li>${CHECK_ICON}${escapeHtml(feature)}</li>`).join('');
}

function syncPlanUI() {
  qsa('.plan-option', els.planOptions).forEach((label) => {
    const selected = label.dataset.plan === state.planId;
    label.classList.toggle('selected', selected);
    const input = qs('input', label);
    if (input) input.checked = selected;
  });
  updateSummary();
}

function showChooseError(message) {
  if (!message) {
    els.chooseError.hidden = true;
    els.chooseError.textContent = '';
    return;
  }
  els.chooseError.textContent = message;
  els.chooseError.hidden = false;
}

function showChooseView() {
  stopTimers();
  state.order = null;
  els.chooseView.hidden = false;
  els.orderView.hidden = true;
  setStep(1);
  replaceUrlParams({ order: null, plan: state.planId });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showInvoiceMessage(message, isError = false) {
  if (!message) {
    els.invoiceMessage.hidden = true;
    els.invoiceMessage.textContent = '';
    return;
  }
  els.invoiceMessage.textContent = message;
  els.invoiceMessage.classList.toggle('info', !isError);
  els.invoiceMessage.hidden = false;
}

function hideInvoiceMessage() {
  showInvoiceMessage('');
}

function stopTimers() {
  clearTimeout(state.pollTimer);
  clearInterval(state.countdownTimer);
  state.pollTimer = null;
  state.countdownTimer = null;
}

function schedulePoll(delayMs) {
  clearTimeout(state.pollTimer);
  if (!state.order || !['pending', 'confirming', 'expired'].includes(state.order.status)) return;
  state.pollTimer = setTimeout(() => pollOrder(true), delayMs);
}

function renderQr(uri) {
  if (!els.qrSvg || typeof globalThis.qrcode !== 'function') return;
  const qr = globalThis.qrcode(0, 'M');
  qr.addData(uri);
  qr.make();
  const count = qr.getModuleCount();
  const margin = 2;
  const size = count + margin * 2;
  let path = '';
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.isDark(row, col)) path += `M${col + margin} ${row + margin}h1v1h-1z`;
    }
  }
  els.qrSvg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  els.qrSvg.innerHTML = `<rect width="${size}" height="${size}" fill="#ffffff"/><path d="${path}" fill="#0b111a"/>`;
  state.qrUri = uri;
}

function updateCountdown() {
  if (!state.order || !els.countdown) return;
  const status = state.order.status;
  if (status === 'paid') {
    els.countdown.textContent = 'Paid';
    return;
  }
  if (status === 'expired') {
    els.countdown.textContent = 'Expired';
    return;
  }
  if (status === 'confirming') {
    els.countdown.textContent = 'Verifying on-chain';
    return;
  }
  const remaining = Math.max(0, Math.floor((state.order.expiresAt - Date.now()) / 1000));
  if (remaining <= 0) {
    els.countdown.textContent = 'Expired — still watching the chain';
    return;
  }
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  els.countdown.textContent = `Invoice expires in ${minutes}:${String(seconds).padStart(2, '0')}`;
}

function renderOrderDetails(order) {
  const plan = getPlan(order.plan);
  const statusLabel = {
    pending: 'Awaiting payment',
    confirming: 'Confirming on-chain',
    paid: 'Paid · licence issued',
    expired: 'Expired',
    refunded: 'Refunded',
  }[order.status] || order.status;
  els.orderDetails.innerHTML = `
    <div class="summary-line"><span>Licence</span><b>${escapeHtml(plan?.name || order.planName)} · ${plan ? `up to ${formatNumber(plan.pages)} pages` : 'lifetime'}</b></div>
    <div class="summary-line"><span>Status</span><b>${escapeHtml(statusLabel)}</b></div>
    <div class="summary-line"><span>Price</span><b>$${escapeHtml(order.priceUsd)} · ${formatNumber(order.amountSats)} sats</b></div>
    <div class="summary-line"><span>Rate locked</span><b>1 BTC = ${money(order.btcUsd)}</b></div>
    <div style="padding-top:12px">
      <span class="copy-label">Order ID</span>
      <div class="copy-field"><code id="orderIdValue">${escapeHtml(order.id)}</code><button class="copy-btn" type="button" data-copy-target="orderIdValue">Copy</button></div>
    </div>`;
}

function renderPaidView(order) {
  const plan = getPlan(order.plan);
  setStep(3);
  clearTimeout(state.pollTimer);
  els.invoicePanel.hidden = true;
  els.successCard.hidden = false;
  els.instructionsCard.hidden = true;
  els.successPlanName.textContent = plan?.name || order.planName || 'Lifetime';
  els.licenseValue.value = order.license;
  els.orderEyebrow.textContent = 'Step 3 of 3 · Licence delivered';
  els.orderHeading.textContent = 'You own CrawlHalo v1.';
  els.orderSubheading.textContent = 'Your licence is active in this browser. Open the app and run your first full audit.';
  storageSet(STORAGE_KEYS.license, order.license);
  storageSet(STORAGE_KEYS.lastOrder, order.id);
  renderOrderDetails(order);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function applyOrder(order) {
  const previousStatus = state.order?.status;
  state.order = order;
  const plan = getPlan(order.plan);
  const address = order.address;
  const sats = Number(order.amountSats);

  if (state.qrUri !== order.uri) renderQr(order.uri);
  els.amountSats.textContent = formatNumber(sats);
  els.amountUsd.textContent = money(order.priceUsd);
  els.btcRate.textContent = money(order.btcUsd);
  els.orderPlanLabel.textContent = plan?.name || order.planName || 'Lifetime';
  els.addressValue.textContent = address;
  els.satsValue.textContent = String(sats);
  els.btcValue.textContent = order.amountBtc;
  els.instructionSats.textContent = `${formatNumber(sats)} sats`;
  els.instructionAddress.textContent = address;
  const confirmations = requiredConfirmations();
  els.instructionConfirmations.textContent = `${confirmations} confirmation${confirmations === 1 ? '' : 's'}`;
  renderOrderDetails(order);

  if (order.status === 'paid') {
    if (order.license) {
      renderPaidView(order);
      if (previousStatus && previousStatus !== 'paid') toast('Payment confirmed — your lifetime licence is ready.');
    } else {
      setStep(2);
      els.invoicePanel.hidden = false;
      els.successCard.hidden = true;
      els.instructionsCard.hidden = false;
      els.statusBadge.className = 'status-badge expired';
      els.statusText.textContent = 'Licence unavailable';
      showInvoiceMessage('This order is marked paid but its licence is not active. Please contact support with your order ID.', true);
    }
    return;
  }

  setStep(2);
  els.invoicePanel.hidden = false;
  els.successCard.hidden = true;
  els.instructionsCard.hidden = false;
  els.newOrderBtn.hidden = order.status !== 'expired';
  els.txBox.hidden = true;
  hideInvoiceMessage();
  els.orderEyebrow.textContent = 'Step 2 of 3 · Send Bitcoin';
  els.orderHeading.textContent = 'Send Bitcoin to unlock CrawlHalo.';
  els.orderSubheading.textContent = 'Send the exact amount below in one on-chain transaction. Keep this page open — your licence appears here automatically after one confirmation.';
  els.statusBadge.className = 'status-badge';

  if (order.status === 'confirming') {
    els.statusBadge.classList.add('confirming');
    els.statusText.textContent = 'Payment detected · confirming';
    els.txBox.hidden = false;
    els.txLink.href = `https://mempool.space/tx/${encodeURIComponent(order.txid || '')}`;
    els.txLink.textContent = order.txid || 'View transaction';
    els.txConfirmations.textContent = `${order.confirmations || 0} of ${confirmations} confirmation${confirmations === 1 ? '' : 's'} — your licence unlocks automatically.`;
    showInvoiceMessage('We see your transaction. Your licence will be issued after confirmation, usually within 10–30 minutes. Keep this page open or bookmark it.', false);
    els.orderHeading.textContent = 'Payment spotted. Waiting for confirmation.';
  } else if (order.status === 'expired') {
    els.statusBadge.classList.add('expired');
    els.statusText.textContent = 'Invoice expired';
    showInvoiceMessage(order.message || 'This invoice has expired. If you already sent BTC, press “Check payment now” or contact support with your transaction ID.', false);
    els.orderHeading.textContent = 'This invoice has expired.';
    els.orderSubheading.textContent = 'If you already sent BTC for this order, press “Check payment now”. We keep watching expired invoices for 24 hours, so a late confirmation can still unlock your licence.';
  } else if (order.status === 'refunded') {
    els.statusBadge.classList.add('expired');
    els.statusText.textContent = 'Refunded';
    els.newOrderBtn.hidden = false;
    showInvoiceMessage('This order has been refunded and its licence revoked. You can start a new order at any time.', false);
  } else {
    els.statusBadge.classList.add('pending');
    els.statusText.textContent = 'Awaiting payment';
    if (order.verification === 'unavailable') {
      showInvoiceMessage('The Bitcoin explorer is temporarily slow. We will keep checking automatically — no action needed.', false);
    }
  }
  updateCountdown();
}

async function pollOrder(auto) {
  if (state.checking || !state.order) return;
  if (!['pending', 'confirming', 'expired'].includes(state.order.status)) return;
  state.checking = true;
  const orderId = state.order.id;
  try {
    const data = await api.getOrder(orderId);
    if (state.order && state.order.id === orderId) applyOrder(data.order);
  } catch (error) {
    if (!auto) showInvoiceMessage(error.message || 'Could not check the payment right now. Please try again.', true);
  } finally {
    state.checking = false;
    if (state.order && state.order.id === orderId) {
      schedulePoll(state.order.status === 'expired' ? 15000 : 5000);
    }
  }
}

async function showOrderView(orderOrId) {
  els.chooseView.hidden = true;
  els.orderView.hidden = false;
  setStep(2);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  clearTimeout(state.pollTimer);

  if (typeof orderOrId === 'string') {
    els.invoicePanel.hidden = false;
    els.statusBadge.className = 'status-badge pending';
    els.statusText.textContent = 'Loading order…';
    try {
      const data = await api.getOrder(orderOrId);
      storageSet(STORAGE_KEYS.lastOrder, data.order.id);
      applyOrder(data.order);
      schedulePoll(5000);
    } catch (error) {
      showChooseView();
      showChooseError(error.message || 'We could not find that order. Check the link and try again.');
    }
    return;
  }

  applyOrder(orderOrId);
  schedulePoll(5000);
}

async function loadConfig() {
  try {
    state.config = await api.getConfig();
    if (state.config.supportUrl) els.supportLink.href = state.config.supportUrl;
    else els.supportLink.href = SUPPORT_URL;
    const count = Number(state.config.requiredConfirmations) || 1;
    els.instructionConfirmations.textContent = `${count} confirmation${count === 1 ? '' : 's'}`;
  } catch {
    els.supportLink.href = SUPPORT_URL;
  }
}

function init() {
  const params = new URLSearchParams(location.search);
  const requestedPlan = params.get('plan');
  if (requestedPlan && getPlan(requestedPlan)) state.planId = requestedPlan;

  const savedEmail = storageGet(STORAGE_KEYS.email) || '';
  if (savedEmail) {
    els.emailInput.value = savedEmail;
    els.recoverEmail.value = savedEmail;
  }
  const lastOrder = storageGet(STORAGE_KEYS.lastOrder);
  if (lastOrder && /^[0-9a-f]{32}$/.test(lastOrder)) {
    els.resumeOrderLink.href = `checkout.html?order=${lastOrder}`;
    els.resumeOrderLink.hidden = false;
    els.recoverOrderId.value = lastOrder;
  }

  renderPlanOptions();
  updateSummary();
  loadConfig();

  els.planOptions.addEventListener('change', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.name !== 'plan') return;
    if (!getPlan(input.value)) return;
    state.planId = input.value;
    syncPlanUI();
    if (!params.get('order')) replaceUrlParams({ plan: state.planId, order: null });
  });

  document.addEventListener('click', async (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-copy-target]') : null;
    if (!button) return;
    const target = document.getElementById(button.dataset.copyTarget);
    if (!target) return;
    const value = 'value' in target && target.tagName === 'TEXTAREA' ? target.value : target.textContent;
    const ok = await copyText(value);
    toast(ok ? 'Copied to clipboard.' : 'Could not copy — select the text and copy it manually.', { error: !ok });
  });

  els.chooseForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    showChooseError('');
    const email = els.emailInput.value.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      showChooseError('Enter a valid email address for recovery, or leave the field blank.');
      els.emailInput.focus();
      return;
    }
    await withButtonBusy(els.createOrderBtn, 'Creating invoice…', async () => {
      try {
        const data = await api.createOrder({ plan: state.planId, email });
        if (email) storageSet(STORAGE_KEYS.email, email);
        storageSet(STORAGE_KEYS.lastOrder, data.order.id);
        replaceUrlParams({ order: data.order.id, plan: state.planId });
        await showOrderView(data.order);
      } catch (error) {
        showChooseError(error.message || 'Could not create your invoice. Please try again.');
      }
    });
  });

  els.checkNowBtn.addEventListener('click', async () => {
    await withButtonBusy(els.checkNowBtn, 'Checking…', async () => {
      if (!state.order) return;
      state.checking = true;
      const orderId = state.order.id;
      try {
        const data = await api.getOrder(orderId);
        if (!state.order || state.order.id !== orderId) return;
        const before = state.order.status;
        applyOrder(data.order);
        if (data.order.status === 'paid') {
          // applyOrder's toast handles the success state
        } else if (data.order.status === 'confirming') {
          showInvoiceMessage('Payment seen in the mempool. Waiting for confirmation — this page will update automatically.', false);
        } else if (data.order.status === 'expired') {
          showInvoiceMessage(data.order.message || 'This invoice has expired. If you already paid, we keep watching for 24 hours.', false);
        } else if (before === 'pending' && data.order.verification === 'unavailable') {
          showInvoiceMessage('The Bitcoin explorer is temporarily slow. No payment has been matched yet — we will keep checking automatically.', false);
        } else {
          showInvoiceMessage('No confirmed payment found for this invoice yet. If you just sent it, wait a moment and check again.', false);
        }
      } catch (error) {
        showInvoiceMessage(error.message || 'Could not check the payment right now. Please try again.', true);
      } finally {
        state.checking = false;
        schedulePoll(state.order?.status === 'expired' ? 15000 : 5000);
      }
    });
  });

  els.newOrderBtn.addEventListener('click', () => {
    showChooseView();
    showChooseError('');
  });

  els.copyLicenseBtn.addEventListener('click', async () => {
    const ok = await copyText(els.licenseValue.value);
    toast(ok ? 'Licence key copied.' : 'Could not copy — select the key and copy it manually.', { error: !ok });
  });

  els.recoverForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    els.recoverMessage.hidden = true;
    els.recoverResult.hidden = true;
    const orderId = els.recoverOrderId.value.trim().toLowerCase();
    const email = els.recoverEmail.value.trim().toLowerCase();
    if (!/^[0-9a-f]{32}$/.test(orderId) || !email) {
      els.recoverMessage.textContent = 'Enter both the 32-character order ID and the email used at checkout.';
      els.recoverMessage.hidden = false;
      return;
    }
    await withButtonBusy(els.recoverBtn, 'Recovering…', async () => {
      try {
        const data = await api.recoverLicense(orderId, email);
        els.recoveredLicense.value = data.license;
        els.recoverResult.hidden = false;
        storageSet(STORAGE_KEYS.license, data.license);
        els.recoverHint.textContent = 'This key has been saved in this browser. Open the app to start using it, or copy it to another device.';
        toast('Licence recovered and saved in this browser.');
      } catch (error) {
        els.recoverMessage.textContent = error.message || 'No active licence matches that order ID and email.';
        els.recoverMessage.hidden = false;
      }
    });
  });

  els.copyRecoveredBtn.addEventListener('click', async () => {
    const ok = await copyText(els.recoveredLicense.value);
    toast(ok ? 'Licence key copied.' : 'Could not copy — select the key and copy it manually.', { error: !ok });
  });

  state.countdownTimer = setInterval(updateCountdown, 1000);

  const orderParam = params.get('order');
  if (orderParam) {
    showOrderView(orderParam);
  } else {
    setStep(1);
    if (params.get('recover') === '1' || location.hash === '#recover') {
      setTimeout(() => {
        qs('#recover')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        els.recoverOrderId.focus({ preventScroll: true });
      }, 120);
    }
  }
}

init();
