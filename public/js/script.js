/* app.js - frontend-only CRUD using localStorage and camera preview
   Works across: index.html, add.html, edit.html
*/

const STORAGE_KEY = 'pisang_tests_v1';

/* Utility: read list from localStorage */
function readList(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if(!raw) return [];
  try { return JSON.parse(raw); } catch(e){ return []; }
}

/* Utility: write list */
function writeList(list){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

/* Utility: generate id */
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }

/* ------------------ For index.html: render table ------------------ */
function renderTable(){
  const container = document.getElementById('table-body');
  if(!container) return;
  const list = readList();
  container.innerHTML = '';
  if(list.length === 0){
    container.innerHTML = `<tr><td colspan="5" class="text-center small-muted">Belum ada hasil test. Tambah data terlebih dahulu.</td></tr>`;
    return;
  }
  list.forEach(item=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><img src="${item.image || 'data:image/svg+xml;utf8,<svg xmlns=...>'}" alt="img" class="thumb"></td>
      <td>
        <strong>${escapeHtml(item.name || 'Pisang')}</strong><br>
        <span class="small-muted">${item.date || ''}</span>
      </td>
      <td>${escapeHtml(item.note || '')}</td>
      <td>${escapeHtml(item.stage || 'Unknown')}</td>
      <td style="min-width:160px">
        <a href="edit.html?id=${item.id}" class="btn btn-sm btn-outline-primary me-1">Edit</a>
        <button class="btn btn-sm btn-outline-danger" onclick="deleteItem('${item.id}')">Delete</button>
      </td>
    `;
    container.appendChild(tr);
  });
}

/* Delete with confirm */
function deleteItem(id){
  if(!confirm('Hapus data ini?')) return;
  const list = readList().filter(i => i.id !== id);
  writeList(list);
  renderTable();
}

/* Escape HTML to avoid injection */
function escapeHtml(s){
  if(!s) return '';
  return String(s).replace(/[&<>"']/g, function(m){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m];
  });
}

/* ------------------ For add/edit pages: form handling ------------------ */
function initForm(pageType='add'){
  // pageType: 'add' or 'edit'
  const form = document.getElementById('pisangForm');
  if(!form) return;

  const fileInput = document.getElementById('imageInput');
  const previewImg = document.getElementById('imagePreview');
  const cameraBtn = document.getElementById('cameraBtn');
  const accessCamBtn = document.getElementById('accessCameraBtn');
  const captureBtn = document.getElementById('captureBtn');
  const video = document.getElementById('cameraPreview');
  let stream = null;
  let capturedDataUrl = null;

  // If edit page, load existing data
  if(pageType === 'edit'){
    const params = new URLSearchParams(location.search);
    const id = params.get('id');
    if(id){
      const item = readList().find(i => i.id === id);
      if(item){
        document.getElementById('name').value = item.name || '';
        document.getElementById('stage').value = item.stage || '';
        document.getElementById('note').value = item.note || '';
        if(item.image){
          previewImg.src = item.image;
          capturedDataUrl = item.image;
          previewImg.classList.remove('d-none');
        }
        // store id in form hidden
        if(document.getElementById('itemId')) document.getElementById('itemId').value = id;
      }
    }
  }

  // image input preview
  fileInput && fileInput.addEventListener('change', (ev)=>{
    const f = ev.target.files[0];
    if(!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      previewImg.src = reader.result;
      previewImg.classList.remove('d-none');
      capturedDataUrl = reader.result;
    };
    reader.readAsDataURL(f);
  });

  // open camera modal / start stream
  accessCamBtn && accessCamBtn.addEventListener('click', async ()=>{
    const modal = new bootstrap.Modal(document.getElementById('cameraModal'));
    modal.show();
    try{
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      video.srcObject = stream;
      await video.play();
    }catch(err){
      console.error('Camera error', err);
      alert('Tidak bisa mengakses kamera. Cek izin atau gunakan upload gambar.');
    }
  });

  // capture snapshot
  captureBtn && captureBtn.addEventListener('click', ()=>{
    if(!video || !video.videoWidth) { alert('Video belum siap'); return; }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    capturedDataUrl = dataUrl;
    previewImg.src = dataUrl;
    previewImg.classList.remove('d-none');
    // stop stream and close modal
    if(stream){
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    const camModalEl = document.getElementById('cameraModal');
    const camModal = bootstrap.Modal.getInstance(camModalEl);
    camModal.hide();
  });

  // When camera modal closed, stop stream if active
  const camModalEl = document.getElementById('cameraModal');
  if(camModalEl){
    camModalEl.addEventListener('hidden.bs.modal', ()=>{
      if(stream){
        stream.getTracks().forEach(t=>t.stop());
        stream = null;
      }
    });
  }

  // Submit form (add or update)
  form.addEventListener('submit', (ev)=>{
    ev.preventDefault();
    const name = document.getElementById('name').value.trim() || 'Pisang';
    const stage = document.getElementById('stage').value.trim() || 'Unknown';
    const note = document.getElementById('note').value.trim() || '';
    const date = new Date().toLocaleString();
    const idField = document.getElementById('itemId');
    if(idField && idField.value){
      // update
      const id = idField.value;
      const list = readList();
      const idx = list.findIndex(i => i.id === id);
      if(idx !== -1){
        list[idx].name = name;
        list[idx].stage = stage;
        list[idx].note = note;
        list[idx].date = date;
        if(capturedDataUrl) list[idx].image = capturedDataUrl;
        writeList(list);
        alert('Data diperbarui.');
        location.href = 'index.html';
      } else {
        alert('Data tidak ditemukan untuk diedit.');
      }
    } else {
      // create new
      const item = {
        id: uid(),
        name, stage, note, date,
        image: capturedDataUrl || ''
      };
      const list = readList();
      list.unshift(item); // recent first
      writeList(list);
      alert('Data tersimpan.');
      location.href = 'index.html';
    }
  });
}

/* ------------------ small helpers for register/login pages ------------------ */
function initAuthForms(){
  const loginForm = document.getElementById('loginForm');
  if(loginForm){
    loginForm.addEventListener('submit', (e)=>{
      e.preventDefault();
      // purely frontend simulation; you can extend to real backend
      alert('Login berhasil (simulasi).');
      // redirect to index
      location.href = 'index.html';
    });
  }
  const regForm = document.getElementById('registerForm');
  if(regForm){
    regForm.addEventListener('submit', (e)=>{
      e.preventDefault();
      alert('Registrasi berhasil (simulasi). Silakan login.');
      location.href = 'login.html';
    });
  }
}

/* On index ready, render */
document.addEventListener('DOMContentLoaded', ()=>{
  if(document.getElementById('table-body')) renderTable();
  if(document.getElementById('pisangForm')){
    const mode = document.body.dataset.page || 'add';
    initForm(mode);
  }
  initAuthForms();
});