/* Open administrative directory + India Post PIN lookup for public enquiry forms. */
(function () {
  'use strict';
  const API = 'https://lgd-json-api.vercel.app/api';
  let statesPromise;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const list = async url => {
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Address directory unavailable');
    const body = await response.json();
    return Array.isArray(body) ? body : (body.data || body.results || []);
  };
  const name = item => String(item?.name || item?.name_en || item?.label || '').trim();
  const code = item => String(item?.code ?? item?.stateCode ?? item?.districtCode ?? item?.id ?? '');
  function field(label, name, control) {
    const wrap = document.createElement('div'); wrap.className = 'field sfs-address-field';
    const id = 'sfs_addr_' + name;
    const labelNode = document.createElement('label'); labelNode.htmlFor = id; labelNode.textContent = label;
    control.id = id; control.name = name; control.required = true; control.setAttribute('aria-label', label);
    wrap.append(labelNode, control);
    const error = document.createElement('span'); error.className = 'field-error'; wrap.append(error);
    return { wrap, control };
  }
  function select(name, placeholder) { const el = document.createElement('select'); el.innerHTML = `<option value="">${esc(placeholder)}</option>`; return el; }
  function options(el, items, placeholder, selected='') {
    el.innerHTML = `<option value="">${esc(placeholder)}</option>` + items.map(item => {
      const label = typeof item === 'string' ? item : name(item);
      return `<option value="${esc(label)}" data-code="${esc(typeof item === 'string' ? '' : code(item))}">${esc(label)}</option>`;
    }).join('');
    if (selected && Array.from(el.options).some(o => o.value.toLowerCase() === selected.toLowerCase())) el.value = Array.from(el.options).find(o => o.value.toLowerCase() === selected.toLowerCase()).value;
  }
  function manual(selectNode, label, pattern, maxLength) {
    const input = document.createElement('input'); input.type = 'text'; input.className = selectNode.className || '';
    input.name = selectNode.name; input.id = selectNode.id; input.required = selectNode.required; input.placeholder = 'Enter ' + label;
    if (pattern) input.pattern = pattern; if (maxLength) input.maxLength = maxLength;
    selectNode.replaceWith(input); return input;
  }
  async function enhance(form, city) {
    if (form.dataset.indiaAddressReady === '1') return;
    form.dataset.indiaAddressReady = '1';
    const cityWrap = city.closest('.field') || city.parentElement;
    const house = document.createElement('input'); house.type='text'; house.className=city.className; house.autocomplete='address-line1';
    const street = document.createElement('input'); street.type='text'; street.className=city.className; street.autocomplete='address-line2';
    const houseField = field('Flat / house number (optional)', 'houseNumber', house); houseField.control.required = false;
    const streetField = field('Street / locality (optional)', 'street', street); streetField.control.required = false;
    const stateField = field('State / Union Territory', 'state', select('state','Select state / UT'));
    const districtField = field('District', 'district', select('district','Select district'));
    const mandalField = field('Mandal / taluk', 'mandal', select('mandal','Select mandal / taluk'));
    const pinField = field('PIN code', 'pincode', select('pincode','Select PIN code'));
    cityWrap.insertAdjacentElement('beforebegin', houseField.wrap);
    houseField.wrap.insertAdjacentElement('afterend', streetField.wrap);
    cityWrap.insertAdjacentElement('afterend', stateField.wrap);
    stateField.wrap.insertAdjacentElement('afterend', districtField.wrap);
    districtField.wrap.insertAdjacentElement('afterend', mandalField.wrap);
    mandalField.wrap.insertAdjacentElement('afterend', pinField.wrap);
    city.setAttribute('placeholder','Village / town'); city.setAttribute('aria-label','Village / town');
    const {control:state}=stateField,{control:district}=districtField,{control:mandal}=mandalField,{control:pin}=pinField;
    pin.add(new Option('Not listed — enter manually','__manual__'));
    pin.addEventListener('change',()=>{if(pin.value==='__manual__')manual(pin,'6-digit PIN code','[1-9][0-9]{5}',6);});
    try {
      if(!statesPromise) statesPromise=list(API+'/states?limit=100');
      options(state,await statesPromise,'Select state / UT');
      state.addEventListener('change',async()=>{
        options(district,[],'Loading districts…'); options(mandal,[],'Select district first');
        try { const st=state.options[state.selectedIndex]; options(district,await list(API+'/districts?stateCode='+encodeURIComponent(st.dataset.code||state.value)+'&limit=100'),'Select district'); }
        catch { manual(state,'state / UT'); manual(district,'district'); manual(mandal,'mandal / taluk'); }
      });
      district.addEventListener('change',async()=>{
        options(mandal,[],'Loading mandals…');
        try { const d=district.options[district.selectedIndex]; options(mandal,await list(API+'/subdistricts?districtCode='+encodeURIComponent(d.dataset.code||district.value)+'&limit=100'),'Select mandal / taluk'); }
        catch { manual(district,'district'); manual(mandal,'mandal / taluk'); }
      });
      mandal.addEventListener('change',async()=>{
        if(mandal.value) city.value=mandal.value;
        options(pin,[],'Loading PIN codes…');
        try {
          const response=await fetch('https://api.postalpincode.in/postoffice/'+encodeURIComponent(mandal.value));
          const body=await response.json(); const offices=body?.[0]?.PostOffice||[];
          const codes=[...new Set(offices.map(item=>String(item.Pincode||'')).filter(value=>/^\d{6}$/.test(value)))];
          options(pin,codes,'Select PIN code'); pin.add(new Option('Not listed — enter manually','__manual__'));
          if(codes.length===1)pin.value=codes[0];
        } catch { options(pin,[],'PIN lookup unavailable'); pin.add(new Option('Not listed — enter manually','__manual__')); }
      });
    } catch {
      manual(state,'state / UT'); manual(district,'district'); manual(mandal,'mandal / taluk'); manual(pin,'6-digit PIN code','[1-9][0-9]{5}',6);
    }
  }
  document.querySelectorAll('form').forEach(form=>{
    if(form.closest('#portalRoot')) return;
    const city=form.querySelector('input[name="city"]');
    if(city) enhance(form,city);
  });
})();
