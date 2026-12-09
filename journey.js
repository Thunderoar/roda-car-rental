(()=>{
const $=id=>document.getElementById(id),t=(m,e)=>localStorage.getItem('roda-language')==='en'?e:m, form=$('booking-form');
const stages=['Preparing','Ready','Key handed over','Active','Returned','Inspection','Completed'];
const labels={'Preparing':['Kereta sedang disediakan','Preparing vehicle'],'Ready':['Sedia diambil','Ready for pickup'],'Delivery':['Dalam penghantaran','Out for delivery'],'Key handed over':['Kunci diserahkan','Key handed over'],'Active':['Sewaan aktif','Rental active'],'Returned':['Kereta dipulangkan','Vehicle returned'],'Inspection':['Pemeriksaan kereta','Vehicle inspection'],'Completed':['Sewaan selesai','Rental completed']};
const label=s=>labels[s]?t(...labels[s]):s;
function node(tag,text,parent,cls){let e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;if(parent)parent.append(e);return e;}
function btn(parent,text,fn){let b=node('button',text,parent,'secondary-button');b.type='button';b.onclick=fn;return b;}
function dialog(title){let d=node('dialog',undefined,document.body,'journey-dialog');node('h2',title,d);btn(d,t('Tutup','Close'),()=>d.close());d.addEventListener('close',()=>d.remove());d.showModal();return d;}
let step = 0;
const panels = [...form.querySelectorAll('[data-checkout-step]')];
const price = $('price-breakdown');
const submit = form.querySelector('[type="submit"]');
const back = $('checkout-back');
const next = $('checkout-next');
const fields = form.elements;
const review = form.querySelector('[data-checkout-step="review"]');

function renderReview() {
    const cash = fields.method.value === 'Cash';
    const deposit = !cash && fields.paymentPlan.value === 'deposit';
    const delivery = fields.handover.value === 'Delivery';
    const format = window.rodaCalendar.format;
    const details = {
        pickup: `${format(fields.start.value)} · ${fields.pickupTime.value}`,
        return: `${format(fields.end.value)} · ${fields.returnTime.value}`,
        handover: delivery ? `${t('Penghantaran', 'Delivery')} · ${fields.deliveryAddress.value}`
            : `${t('Ambil sendiri', 'Self pickup')} · ${fields.location.value}`,
        name: fields.name.value,
        phone: fields.phone.value,
        email: fields.email.value,
        method: fields.method.selectedOptions[0].textContent,
        amountLabel: cash ? t('Bayar semasa ambil', 'Due at pickup') : t('Bayaran sekarang', 'Pay now'),
        amount: money(Number(price.dataset.total) * (deposit ? .2 : 1)),
        plan: deposit ? t('Deposit 20%', '20% deposit') : t('Bayaran penuh', 'Full payment')
    };
    for (const entry of review.querySelectorAll('[data-review]')) entry.textContent = details[entry.dataset.review];
}
form.addEventListener('roda:booking-quote-changed', () => {
    if (!review.hidden) renderReview();
});

function draw() {
    const names = [t('Perjalanan', 'Trip'), t('Lesen & bayaran', 'Licence & payment'), t('Semak', 'Review')];
    const progress = $('checkout-steps');
    progress.replaceChildren();
    names.forEach((name, index) => {
        const item = node('li', name, progress);
        if (index === step) {
            item.className = 'current';
            item.setAttribute('aria-current', 'step');
        }
    });
    panels.forEach((panel, index) => { panel.hidden = index !== step; });
    price.hidden = step === 1;
    back.hidden = step === 0;
    next.hidden = step === 2;
    submit.hidden = step !== 2;
    $('checkout-fine-print').hidden = step !== 2;
    if (step === 2) renderReview();
}

function goToStep(index) {
    step = index;
    draw();
    const heading = panels[step].querySelector('h3');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    form.closest('.modal').scrollTop = 0;
}

function invalidField(panel) {
    return [...panel.querySelectorAll('input, select, textarea')].find(field => field.willValidate && !field.validity.valid);
}

function advance() {
    const invalid = invalidField(panels[step]);
    if (invalid) invalid.reportValidity();
    else if (step < panels.length - 1) goToStep(step + 1);
}

back.addEventListener('click', () => goToStep(step - 1));
next.addEventListener('click', advance);
fields.handover.onchange = () => {
    const delivery = fields.handover.value === 'Delivery';
    $('delivery-field').hidden = !delivery;
    fields.deliveryAddress.required = delivery;
};
window.rodaWizard = () => {
    step = 0;
    fields.handover.onchange();
    draw();
};
form.addEventListener('submit', event => {
    if (step !== 2) {
        event.preventDefault();
        event.stopImmediatePropagation();
        advance();
        return;
    }
    for (const [index, panel] of panels.entries()) {
        const invalid = invalidField(panel);
        if (!invalid) continue;
        event.preventDefault();
        event.stopImmediatePropagation();
        goToStep(index);
        invalid.reportValidity();
        return;
    }
}, true);
const money=n=>'RM '+Number(n).toFixed(2);
async function pay(b,d,amount){let box=dialog(t('Bayar baki','Pay balance'));node('h3',money(amount),box);let m=node('select',undefined,box);for(let x of ['QR','Bank','Cash'])m.add(new Option(x,x));let info=node('div',undefined,box),ref=node('input',undefined,box),file=node('input',undefined,box);ref.placeholder='Payment reference';file.type='file';file.accept='image/png,image/jpeg';function update(){info.replaceChildren();ref.hidden=file.hidden=m.value==='Cash';if(m.value==='QR'&&d.qr){let im=node('img',undefined,info);im.src=d.qr;im.style.maxWidth='220px';}else node('p',m.value==='Bank'?d.bank||'Bank unavailable':m.value==='Cash'?'Pay at pickup':'QR unavailable',info);}m.onchange=update;update();btn(box,t('Hantar bayaran','Submit payment'),async()=>{try{let receipt='';if(m.value!=='Cash'){let f=file.files[0];if(!f||f.size>2000000)throw Error('Receipt required (max 2 MB)');receipt=await new Promise((ok,no)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f);});}await window.rodaApi('pay-submit',{id:b.id,amount,method:m.value,reference:ref.value,receipt});box.close();refresh();}catch(e){alert(e.message);}});}
let running=false;async function refresh(){if(running||!window.rodaCurrentUser)return;running=true;try{let d=await window.rodaApi('module-data');for(let card of document.querySelectorAll('[data-booking-id]')){let b=d.bookings.find(x=>String(x.id)===card.dataset.bookingId);if(!b)continue;card.querySelector('.journey-panel')?.remove();let panel=node('div',undefined,null,'journey-panel'),p=d.payments.filter(x=>String(x.booking_id)===String(b.id)),paid=p.filter(x=>x.status==='Approved').reduce((a,x)=>a+Number(x.amount),0),pending=p.filter(x=>x.status==='Pending').reduce((a,x)=>a+Number(x.amount),0),stage=b.stage||(b.status==='Sedang disewa'?'Active':b.status==='Selesai'?'Completed':''),terminal=['Ditolak','Dibatalkan'].includes(b.status);node('h3',t('Perjalanan anda','Your rental journey'),panel);let line=node('div',undefined,panel,'journey-dates');node('strong',t('Ambil','Pickup')+' · '+b.start_date+' '+(b.pickup_time||'10:00').slice(0,5),line);node('strong',t('Pulang','Return')+' · '+b.end_date+' '+(b.return_time||'10:00').slice(0,5),line);node('p',(b.handover||'Pickup')+' · '+(b.delivery_address||b.location),panel);let list=node('div',undefined,panel,'journey-timeline'),seq=['Submitted','Confirmed',...stages.map(x=>x==='Ready'&&b.handover==='Delivery'?'Delivery':x)],idx=stage?seq.indexOf(stage):b.status==='Menunggu pengesahan'?0:1;if(terminal){node('div',b.status==='Ditolak'?t('Tempahan ditolak','Booking rejected'):t('Tempahan dibatalkan','Booking cancelled'),list,'closed-stage');}else seq.forEach((x,i)=>node('div',(i<idx?'✓ ':i===idx?'● ':'○ ')+(x==='Submitted'?t('Tempahan dihantar','Booking submitted'):x==='Confirmed'?t('Tempahan diluluskan','Booking approved'):label(x)),list,!terminal&&i<=idx?'done':''));let advice=terminal?t('Tempahan ditutup. Hubungi staf jika perlu.','Booking closed. Contact staff if needed.'):stage==='Ready'?t('Hadir pada masa ambil dan bawa lesen asal.','Arrive at pickup time with your original licence.'):stage==='Delivery'?t('Tunggu staf di alamat penghantaran.','Wait for staff at your delivery address.'):stage==='Active'||stage==='Key handed over'?t('Pulangkan kereta dan kunci sebelum waktu pulang.','Return vehicle and key by the return time.'):stage==='Completed'?t('Terima kasih! Sewaan selesai.','Thank you! Rental complete.'):stage==='Returned'||stage==='Inspection'?t('Tunggu pemeriksaan staf.','Wait for staff inspection.'):t('Tunggu semakan atau persediaan staf. Semak baki bayaran.','Wait for staff review or preparation. Check payment balance.');if(!terminal&&p.some(x=>x.status==='Rejected'))advice+=' '+t('Bayaran ditolak; semak dan hantar semula.','Payment rejected; review and resubmit.');if(!terminal&&d.verification?.status==='Rejected')advice+=' '+t('Lesen ditolak; hubungi staf atau kemas kini profil.','Licence rejected; contact staff or update profile.');node('h4',t('Apa seterusnya?','What’s next?'),panel);node('p',advice,panel,'journey-next');if(b.note)node('p',b.note,panel);node('p',t('Disahkan','Verified')+' '+money(paid)+' · '+t('Menunggu','Pending')+' '+money(pending)+' · '+t('Baki','Balance')+' '+(terminal?'—':money(Math.max(0,b.total-paid))),panel);if(!terminal&&['Menunggu pengesahan','Diluluskan','Disahkan'].includes(b.status)&&b.total-paid-pending>0.005)btn(panel,t('Bayar baki','Pay balance'),()=>pay(b,d,b.total-paid-pending));let events=(d.events||[]).filter(x=>String(x.booking_id)===String(b.id));if(events.length){let details=node('details',undefined,panel);node('summary',t('Sejarah status','Status history'),details);for(let ev of events)node('p',ev.created_at+' · '+label(ev.stage)+' · '+ev.note,details);}let action=card.querySelector('.booking-actions'),button=action.querySelector('.booking-view-details');if(!button){button=btn(action,t('Lihat butiran','View details')+' →',()=>{});button.classList.add('booking-view-details');}button.textContent=t('Lihat butiran','View details')+' →';button.onclick=()=>{let box=dialog(t('Butiran tempahan','Booking details'));box.classList.add('booking-detail-dialog');let heading=node('div',undefined,box,'booking-detail-heading');heading.textContent=card.querySelector('.booking-car').textContent+' · '+card.querySelector('.booking-meta').textContent;box.append(panel);let history=node('section',undefined,box,'booking-payment-history');node('h3',t('Rekod pembayaran','Payment history'),history);if(!p.length)node('p',t('Tiada pembayaran direkodkan.','No payments recorded.'),history);for(let x of p){node('p',x.method+' · '+money(x.amount)+' · '+x.status,history);if(x.receipt){let a=node('a',t('Lihat bukti bayaran','View payment proof'),history);a.href=x.receipt;a.download='payment-proof.png';}}};}}catch(e){console.warn(e);}finally{running=false;}}
const old=window.rodaDetails;window.rodaDetails=async()=>{await old?.();await refresh();};new MutationObserver(()=>{if($('bookings-view').classList.contains('active')&&document.querySelector('[data-booking-id]:not(:has(.booking-view-details))'))refresh();}).observe($('booking-list'),{childList:true});setInterval(()=>{if($('bookings-view').classList.contains('active'))refresh();},15000);$('journey-notifications').onclick=async()=>{if(!window.rodaCurrentUser){window.rodaLogin();return;}let box=dialog(t('Notifikasi tempahan','Booking notifications'));try{let d=await window.rodaApi('module-data');for(let e of [...d.events].reverse())node('p',e.created_at+' · '+label(e.stage)+' · '+e.note,box);if(!d.events.length)node('p',t('Tiada kemas kini lagi.','No updates yet.'),box);}catch(e){node('p',e.message,box);}};
})();
