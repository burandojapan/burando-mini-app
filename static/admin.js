function safeEncode(value) { return encodeURIComponent(value).replace(/'/g, "%27"); }
localStorage.removeItem("burandoAdminKey");
// BURANDO_FINAL_UZRU_AUTOCODE_V2

// =========================================================
// BURANDO_FINAL_UZRU_AUTOCODE_V2
// =========================================================

(() => {
  const nativeFetch = window.fetch.bind(window);

  window.__burandoAdminProducts =
    window.__burandoAdminProducts || [];

  let lastProductCode = null;


  function ensureRuField() {
    const uz =
      document.getElementById("pDescription");

    if (!uz) return null;

    let ru =
      document.getElementById("pDescriptionRu");

    if (!ru) {
      const wrap =
        document.createElement("label");

      wrap.className =
        "burando-ru-description";

      wrap.innerHTML = `
        <span>Описание RU 🇷🇺</span>
        <textarea
          id="pDescriptionRu"
          rows="5"
          placeholder="Mahsulot tavsifini rus tilida yozing"
        ></textarea>
      `;

      const parent =
        uz.closest("label") ||
        uz.parentElement;

      if (parent?.parentNode) {
        parent.parentNode.insertBefore(
          wrap,
          parent.nextSibling
        );
      }

      ru =
        document.getElementById(
          "pDescriptionRu"
        );
    }

    return ru;
  }


  function setupCodeInput() {
    const code =
      document.getElementById("pCode");

    if (!code) return;

    code.readOnly = true;
    code.required = false;

    if (!code.value) {
      code.placeholder =
        "Avtomatik: BD-000xxx";
    }
  }


  function syncRuFromCurrentProduct() {
    setupCodeInput();

    const ru = ensureRuField();

    const code =
      document.getElementById("pCode");

    if (!ru || !code) return;

    const currentCode =
      String(code.value || "").trim();


    if (currentCode === lastProductCode) {
      return;
    }

    lastProductCode = currentCode;

    ru.dataset.dirty = "";


    if (!currentCode) {
      ru.value = "";
      return;
    }


    const product =
      (window.__burandoAdminProducts || [])
      .find(
        item =>
          String(item?.code || "") ===
          currentCode
      );


    if (product) {
      ru.value =
        product.description_ru || "";
    }
  }


  document.addEventListener(
    "input",
    event => {
      if (
        event.target?.id ===
        "pDescriptionRu"
      ) {
        event.target.dataset.dirty = "1";
      }
    }
  );


  window.fetch = async function(
    input,
    init = {}
  ) {
    const url =
      typeof input === "string"
        ? input
        : (input?.url || "");

    const method =
      String(
        init?.method ||
        input?.method ||
        "GET"
      ).toUpperCase();


    let nextInit = init;


    if (
      url.includes("/api/admin/products") &&
      (method === "POST" || method === "PUT") &&
      init?.body
    ) {
      try {
        const data =
          JSON.parse(init.body);

        const uz =
          document.getElementById(
            "pDescription"
          );

        const ru =
          ensureRuField();

        const uzText =
          String(
            uz?.value ||
            data.description_uz ||
            data.description ||
            ""
          ).trim();

        const ruText =
          String(
            ru?.value ||
            data.description_ru ||
            ""
          ).trim();


        data.description =
          uzText;

        data.description_uz =
          uzText;

        data.description_ru =
          ruText;


        // Yangi mahsulot kodini backend/Supabase beradi.
        if (method === "POST") {
          delete data.code;
        }


        nextInit = {
          ...init,
          body: JSON.stringify(data)
        };

      } catch (error) {
        console.warn(
          "BURANDO product payload:",
          error
        );
      }
    }


    const response =
      await nativeFetch(
        input,
        nextInit
      );


    if (
      url.includes("/api/admin/products") &&
      method === "GET"
    ) {
      response
        .clone()
        .json()
        .then(data => {
          if (Array.isArray(data)) {
            window.__burandoAdminProducts =
              data;

            setTimeout(
              syncRuFromCurrentProduct,
              0
            );
          }
        })
        .catch(() => {});
    }


    return response;
  };


  function initBurandoAdminFields() {
    setupCodeInput();
    ensureRuField();
    syncRuFromCurrentProduct();
  }


  if (
    document.readyState === "loading"
  ) {
    document.addEventListener(
      "DOMContentLoaded",
      initBurandoAdminFields
    );
  } else {
    initBurandoAdminFields();
  }


  const observer =
    new MutationObserver(() => {
      initBurandoAdminFields();
    });


  observer.observe(
    document.documentElement,
    {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["value"]
    }
  );


  setInterval(
    syncRuFromCurrentProduct,
    500
  );

})();

const $ = id => document.getElementById(id);

let adminKey =
  sessionStorage.getItem("burandoAdminKey") || "";

let products = [];
let orders = [];

function toast(message) {
  const el = $("toast");

  el.textContent = message;

  el.classList.remove("hidden");

  clearTimeout(window.__toastTimer);

  window.__toastTimer =
    setTimeout(() => {
      el.classList.add("hidden");
    }, 2500);
}

async function api(
  url,
  options = {}
) {
  const headers = {
    ...(options.headers || {}),
    "X-Admin-Key": adminKey,
  };

  if (
    options.body &&
    !headers["Content-Type"]
  ) {
    headers["Content-Type"] =
      "application/json";
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  let response;
  try {
    response = await fetch(url, { ...options, headers, signal: controller.signal });
  } catch (error) {
    throw new Error(error.name === 'AbortError'
      ? 'Server javobi kechikdi. Amal natijasini yangilab tekshiring.'
      : 'Ulanishda xato. Internetni tekshirib, natijani yangilang.');
  } finally { clearTimeout(timer); }

  let data = {};

  try {
    data = await response.json();
  }
  catch (_) {}

  if (!response.ok) {
    throw new Error(
      (Array.isArray(data.detail) ? data.detail.map(x => x.msg || 'Maydonni tekshiring').join('; ') : data.detail) ||
      `HTTP ${response.status}`
    );
  }

  return data;
}

function lines(value) {
  return String(value || "")
    .split(/\r?\n/)
    .map(x => x.trim())
    .filter(Boolean);
}

function valueList(value) {
  if (Array.isArray(value)) {
    return value;
  }

  if (!value) {
    return [];
  }

  try {
    const parsed = JSON.parse(value);

    return Array.isArray(parsed)
      ? parsed
      : [String(parsed)];
  }
  catch (_) {
    return [String(value)];
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function showAdmin() {
  $("loginBox")
    .classList.add("hidden");

  $("adminApp")
    .classList.remove("hidden");
}

function showLogin() {
  $("adminApp")
    .classList.add("hidden");

  $("loginBox")
    .classList.remove("hidden");
}

async function login() {
  if ($("loginBtn").disabled) return;
  adminKey =
    $("adminKey").value.trim();

  if (!adminKey) {
    toast("Admin kalitini kiriting");
    return;
  }

  $("loginBtn").disabled = true;
  if ($('adminLoginError')) $('adminLoginError').textContent = '';
  try {
    await api("/api/admin/session");

    sessionStorage.setItem(
      "burandoAdminKey",
      adminKey
    );

    showAdmin();

    await loadProducts();

    toast("Admin panel ochildi");
  }
  catch (error) {
    toast(
      "Kirish xatosi: " +
      error.message
    );
    if ($('adminLoginError')) $('adminLoginError').textContent = 'Kirish amalga oshmadi. Kalitni va internet aloqasini tekshiring.';
  } finally { $("loginBtn").disabled = false; }
}

function logout() {
  sessionStorage.removeItem(
    "burandoAdminKey"
  );

  adminKey = "";

  $("adminKey").value = "";

  showLogin();
}

async function loadProducts() {
  try {
    products =
      await api(
        "/api/admin/products"
      );

    renderProducts();
  }
  catch (error) {
    toast(error.message);
  }
}

function renderProducts() {
  const box = $("productsList");

  if (!products.length) {
    box.innerHTML =
      '<div class="card">Mahsulot yo‘q</div>';

    return;
  }

  box.innerHTML =
    products.map(p => {

      const images =
        valueList(p.images);

      const image =
        images[0] || "";

      return `
        <div class="item">

          <div class="productRow">

            ${
              image
                ? `<img src="${escapeHtml(image)}">`
                : `<div style="
                    width:80px;
                    height:80px;
                    background:#eee;
                    border-radius:12px">
                   </div>`
            }

            <div class="grow">

              <div class="title">
                ${escapeHtml(p.name)}
              </div>

              <div class="meta">
                ${escapeHtml(p.code)}
                ·
                ${escapeHtml(p.category)}
              </div>

              <div class="price">
                $${Number(p.price || 0).toFixed(2)}
                ${p.price_uzs!=null?`<small>${Number(p.price_uzs).toLocaleString('uz-UZ')} so‘m</small>`:''}
              </div>

              <span class="badge">
                ${
                  p.active === false
                    ? "Yashirilgan"
                    : "Saytda"
                }
              </span>

            </div>

          </div>

          <div
            class="row"
            style="margin-top:12px"
          >

            <button
              class="secondary"
              onclick="editProduct(
                '${safeEncode(p.code)}'
              )"
            >
              ✏️ Tahrirlash
            </button>

            ${
              p.active === false
                ? ""
                : `
                  <button
                    class="danger"
                    onclick="hideProduct(
                      '${safeEncode(p.code)}'
                    )"
                  >
                    🗑 Yashirish
                  </button>
                `
            }

          </div>

        </div>
      `;
    }).join("");
}

function openNewProduct() {
  productColorImages = {};
  $("editingCode").value = "";

  $("productForm").reset();

  $("pActive").checked = true;

  if (document.getElementById("pImageFiles")) {
    document.getElementById("pImageFiles").value = "";
  }

  if (document.getElementById("uploadStatus")) {
    document.getElementById("uploadStatus").textContent = "";
  }

  renderImagePreview();

  $("productForm")
    .classList.remove("hidden");

  $("pCode").focus();
}

function closeProductForm() {
  $("productForm")
    .classList.add("hidden");
}

function editProduct(
  encodedCode
) {
  const code =
    decodeURIComponent(
      encodedCode
    );

  const p =
    products.find(
      x => x.code === code
    );

  if (!p) {
    return;
  }

  $("editingCode").value =
    p.code || "";

  $("pCode").value =
    p.code || "";

  $("pName").value =
    p.name || "";

  $("pPrice").value = p.price ?? "";
  $("pPriceUzs").value = p.price_uzs ?? "";
  $("pSalePriceUzs").value = p.sale_price_uzs ?? "";
  $("pSalePrice").value = p.sale_price ?? "";
  function localDate(v) { if(!v) return ''; const d=new Date(v); return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16); }
  $("pSaleStart").value = localDate(p.sale_start);
  $("pSaleEnd").value = localDate(p.sale_end);

  $("pCategory").value =
    p.category || "accessories";

  $("pDescription").value =
    p.description || "";

  $("pImages").value =
    valueList(
      p.images
    ).join("\n");

  renderImagePreview();

  $("pSizes").value =
    valueList(
      p.sizes
    ).join("\n");

  $("pColors").value =
    valueList(
      p.colors
    ).join("\n");
  productColorImages = {...(p.color_images || {})};
  renderColorImageEditor();

  $("pActive").checked =
    p.active !== false;

  $("productForm")
    .classList.remove("hidden");

  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
}



// =================================================
// BURANDO ADMIN IMAGE UPLOAD V3
// =================================================

async function uploadProductImages() {
  const input = document.getElementById("pImageFiles");
  const button = document.getElementById("uploadImagesBtn");
  const status = document.getElementById("uploadStatus");
  const textarea = document.getElementById("pImages");

  if (!input || !textarea) {
    toast("Rasm yuklash elementi topilmadi");
    return;
  }

  const files = Array.from(input.files || []);

  if (!files.length) {
    toast("Avval rasm tanlang");
    return;
  }

  if (button) {
    button.disabled = true;
  }

  const currentUrls = String(textarea.value || "")
    .split(/\r?\n/)
    .map(x => x.trim())
    .filter(Boolean);

  const uploadedUrls = [];
  if (files.some(f => f.size > 5 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(f.type))) {
    toast('Har bir rasm JPEG, PNG yoki WebP formatida, 5 MB gacha bo‘lsin');
    if (button) button.disabled = false;
    return;
  }

  try {

    for (let i = 0; i < files.length; i++) {

      const file = files[i];

      if (status) {
        status.textContent =
          `⏳ Yuklanmoqda ${i + 1}/${files.length}: ${file.name}`;
      }

      const form = new FormData();

      form.append(
        "file",
        file,
        file.name
      );

      const response = await fetch(
        "/api/admin/upload",
        {
          method: "POST",
          headers: {
            "X-Admin-Key": adminKey
          },
          body: form
        }
      );

      let data = {};

      try {
        data = await response.json();
      } catch (_) {}

      if (!response.ok) {
        throw new Error(
          data.detail ||
          `Upload xatosi HTTP ${response.status}`
        );
      }

      if (!data.url) {
        throw new Error(
          "Server rasm URL qaytarmadi"
        );
      }

      uploadedUrls.push(data.url);
      textarea.value = [...new Set([...currentUrls, ...uploadedUrls])].join("\n");
      renderImagePreview();
    }

    const allUrls = [
      ...currentUrls,
      ...uploadedUrls
    ];

    textarea.value =
      [...new Set(allUrls)].join("\n");

    input.value = "";

    renderImagePreview();

    if (status) {
      status.textContent =
        `✅ ${uploadedUrls.length} ta rasm yuklandi`;
    }

    toast(
      `✅ ${uploadedUrls.length} ta rasm yuklandi`
    );

  } catch (error) {

    console.error(error);

    if (status) {
      status.textContent =
        "❌ " + error.message;
    }

    toast(
      "Rasm yuklash xatosi: " +
      error.message
    );

  } finally {

    if (button) {
      button.disabled = false;
    }
  }
}


let productColorImages = {};
document.getElementById('pColors').addEventListener('input',renderColorImageEditor);
document.getElementById('pImages').addEventListener('input',renderColorImageEditor);
function renderColorImageEditor() {
  const target=document.getElementById('colorImageEditor'); if(!target)return;
  const images=lines($('pImages').value), colors=lines($('pColors').value);
  target.replaceChildren();
  for(const color of colors){
    const label=document.createElement('label'), title=document.createElement('span'), select=document.createElement('select');
    title.textContent=color; select.setAttribute('aria-label',color+' — rasm');
    const empty=document.createElement('option');empty.value='';empty.textContent='Rasm biriktirilmagan';select.append(empty);
    images.forEach((url,i)=>{const o=document.createElement('option');o.value=url;o.textContent=`Rasm ${i+1}`;select.append(o);});
    select.value=images.includes(productColorImages[color])?productColorImages[color]:'';
    if(!select.value) delete productColorImages[color];
    select.onchange=()=>{if(select.value)productColorImages[color]=select.value;else delete productColorImages[color];};
    label.append(title,select);target.append(label);
  }
}
function renderImagePreview() {
  renderColorImageEditor();
  const textarea =
    document.getElementById("pImages");

  const preview =
    document.getElementById("imagePreview");

  if (!textarea || !preview) {
    return;
  }

  const urls = String(textarea.value || "")
    .split(/\r?\n/)
    .map(x => x.trim())
    .filter(Boolean);

  if (!urls.length) {
    preview.innerHTML = "";
    return;
  }

  preview.innerHTML = urls.map(
    (url, index) => `
      <div class="previewItem">

        <img
          src="${escapeHtml(url)}"
          alt="Mahsulot rasmi"
          loading="lazy"
        >

        <button
          type="button"
          class="previewRemove"
          onclick="removeProductImage(${index})"
          title="Rasmni olib tashlash"
        >
          ×
        </button>

      </div>
    `
  ).join("");
}


function removeProductImage(index) {
  const textarea =
    document.getElementById("pImages");

  if (!textarea) return;

  const urls = String(textarea.value || "")
    .split(/\r?\n/)
    .map(x => x.trim())
    .filter(Boolean);

  urls.splice(index, 1);

  textarea.value = urls.join("\n");

  renderImagePreview();
}


async function saveProduct(event) {
  event.preventDefault();

  const editing =
    $("editingCode").value.trim();

  const payload = {
    price_uzs: null,
    sale_price_uzs: null,
    sale_price: $("pSalePrice").value ? Number($("pSalePrice").value) : null,
    sale_start: $("pSaleStart").value ? new Date($("pSaleStart").value).toISOString() : null,
    sale_end: $("pSaleEnd").value ? new Date($("pSaleEnd").value).toISOString() : null,
    code:
      $("pCode").value.trim(),

    name:
      $("pName").value.trim(),

    price:
      Number(
        $("pPrice").value
      ),

    category:
      $("pCategory").value,

    description:
      $("pDescription")
        .value.trim(),

    images:
      lines(
        $("pImages").value
      ),

    sizes:
      lines(
        $("pSizes").value
      ),

    colors:
      lines(
        $("pColors").value
      ),
    color_images: Object.fromEntries(Object.entries(productColorImages).filter(([color,url])=>lines($('pColors').value).includes(color)&&lines($('pImages').value).includes(url))),

    active:
      $("pActive").checked,
  };

  try {
    if (editing) {
      await api(
        `/api/admin/products/${
          safeEncode(editing)
        }`,
        {
          method: "PUT",
          body:
            JSON.stringify(payload),
        }
      );

      toast("Mahsulot yangilandi");
    }
    else {
      await api(
        "/api/admin/products",
        {
          method: "POST",
          body:
            JSON.stringify(payload),
        }
      );

      toast("Mahsulot qo‘shildi");
    }

    closeProductForm();

    await loadProducts();
  }
  catch (error) {
    toast(
      "Xato: " +
      error.message
    );
  }
}

async function hideProduct(
  encodedCode
) {
  const code =
    decodeURIComponent(
      encodedCode
    );

  if (
    !confirm(
      `${code} mahsulotini saytdan yashiraymi?`
    )
  ) {
    return;
  }

  try {
    await api(
      `/api/admin/products/${
        safeEncode(code)
      }`,
      {
        method: "DELETE",
      }
    );

    toast("Mahsulot yashirildi");

    await loadProducts();
  }
  catch (error) {
    toast(error.message);
  }
}

async function loadOrders() {
  try {
    orders =
      await api(
        "/api/admin/orders"
      );

    renderOrders();
  }
  catch (error) {
    toast(error.message);
  }
}

function formatDate(value) {
  if (!value) {
    return "";
  }

  try {
    return new Date(
      value
    ).toLocaleString();
  }
  catch (_) {
    return value;
  }
}

function renderOrders() {
  const box =
    $("ordersList");

  if (!orders.length) {
    box.innerHTML =
      '<div class="card">Hozircha buyurtma yo‘q</div>';

    return;
  }

  box.innerHTML =
    orders.map(order => {

      const items =
        Array.isArray(order.items)
          ? order.items
          : [];

      const itemHtml =
        items.map(item => `
          <div class="orderItem">
            •
            ${escapeHtml(item.title)}
            ×
            ${Number(item.qty || 0)}
            —
            $${Number(
              item.line_total || 0
            ).toFixed(2)}
            ${
              item.size
                ? ` · ${escapeHtml(item.size)}`
                : ""
            }
            ${
              item.color
                ? ` · ${escapeHtml(item.color)}`
                : ""
            }
          </div>
        `).join("");

      return `
        <div class="item">

          <div class="title">
            ${escapeHtml(order.order_code)}
          </div>

          <div class="meta">
            ${escapeHtml(order.customer_name)}
            ·
            ${escapeHtml(order.phone)}
          </div>

          <div class="meta">
            📍
            ${escapeHtml(order.address)}
          </div>

          <div class="meta">
            ${escapeHtml(
              formatDate(order.created_at)
            )}
          </div>

          <div class="price">
            $${Number(
              order.total || 0
            ).toFixed(2)}
          </div>

          <span
            class="badge ${
              escapeHtml(
                order.payment_status
              )
            }"
          >
            To‘lov:
            ${escapeHtml(
              order.payment_status
            )}
          </span>

          <span class="badge">
            Buyurtma:
            ${escapeHtml(
              order.order_status
            )}
          </span>

          <div class="orderItems">
            ${itemHtml}
          </div>

          <div class="orderControls">

            <select
              id="payment-${
                escapeHtml(order.order_code)
              }"
            >
              <option
                value="pending"
                ${
                  order.payment_status === "pending"
                    ? "selected"
                    : ""
                }
              >
                To‘lov kutilmoqda
              </option>

              <option
                value="paid"
                ${
                  order.payment_status === "paid"
                    ? "selected"
                    : ""
                }
              >
                To‘landi
              </option>

              <option
                value="failed"
                ${
                  order.payment_status === "failed"
                    ? "selected"
                    : ""
                }
              >
                To‘lov xato
              </option>

              <option
                value="cancelled"
                ${
                  order.payment_status === "cancelled"
                    ? "selected"
                    : ""
                }
              >
                Bekor qilindi
              </option>

              <option
                value="refunded"
                ${
                  order.payment_status === "refunded"
                    ? "selected"
                    : ""
                }
              >
                Pul qaytarildi
              </option>
            </select>

            <select
              id="status-${
                escapeHtml(order.order_code)
              }"
            >

              <option value="received">Buyurtma qabul qilindi</option>
              <option value="preparing_japan">Yaponiyada tayyorlanmoqda</option>
              <option value="shipped_japan">Yaponiyadan jo‘natildi</option>
              <option value="in_transit">Yo‘lda</option>
              <option value="arrived_uz">O‘zbekistonga yetib keldi</option>
              <option value="out_for_delivery">Yetkazilmoqda</option>
              <option value="delivered">Yetkazildi</option>
              <option value="cancelled">Bekor qilindi</option>
            </select>

          </div>

          <button
            class="primary"
            style="
              width:100%;
              margin-top:8px
            "
            onclick="saveOrderStatus(
              '${safeEncode(
                order.order_code
              )}'
            )"
          >
            Holatni saqlash
          </button>

        </div>
      `;
    }).join("");

  for (
    const order of orders
  ) {
    const el =
      document.getElementById(
        `status-${order.order_code}`
      );

    if (el) {
      el.value =
        order.order_status;
    }
  }
}

async function saveOrderStatus(
  encodedCode
) {
  const code =
    decodeURIComponent(
      encodedCode
    );

  const payment =
    document.getElementById(
      `payment-${code}`
    ).value;

  const status =
    document.getElementById(
      `status-${code}`
    ).value;

  try {
    await api(
      `/api/admin/orders/${
        safeEncode(code)
      }`,
      {
        method: "PATCH",
        body:
          JSON.stringify({
            payment_status:
              payment,

            order_status:
              status,
          }),
      }
    );

    toast("Buyurtma yangilandi");

    await loadOrders();
  }
  catch (error) {
    toast(error.message);
  }
}

function switchTab(tab) {
  document
    .querySelectorAll(".tab")
    .forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.tab === tab
      );
    });

  $("productsTab")
    .classList.toggle(
      "hidden",
      tab !== "products"
    );

  $("ordersTab")
    .classList.toggle(
      "hidden",
      tab !== "orders"
    );

  if (tab === "orders") {
    loadOrders();
  }
}

$("loginBtn")
  .addEventListener(
    "click",
    login
  );

$("logoutBtn")
  .addEventListener(
    "click",
    logout
  );

$("newProductBtn")
  .addEventListener(
    "click",
    openNewProduct
  );

$("cancelProductBtn")
  .addEventListener(
    "click",
    closeProductForm
  );

$("productForm")
  .addEventListener(
    "submit",
    saveProduct
  );

$("refreshOrdersBtn")
  .addEventListener(
    "click",
    loadOrders
  );

document
  .querySelectorAll(".tab")
  .forEach(button => {
    button.addEventListener(
      "click",
      () => switchTab(
        button.dataset.tab
      )
    );
  });

window.editProduct =
  editProduct;

window.hideProduct =
  hideProduct;

window.saveOrderStatus =
  saveOrderStatus;




const burandoUploadButton =
  document.getElementById("uploadImagesBtn");

if (burandoUploadButton) {
  burandoUploadButton.addEventListener(
    "click",
    uploadProductImages
  );
}

const burandoImagesTextarea =
  document.getElementById("pImages");

if (burandoImagesTextarea) {
  burandoImagesTextarea.addEventListener(
    "input",
    renderImagePreview
  );
}

window.removeProductImage =
  removeProductImage;




// =========================================================
// BURANDO ADMIN PWA V1
// =========================================================

let burandoInstallPrompt = null;


function burandoIsStandalone() {
  return (
    window.matchMedia(
      "(display-mode: standalone)"
    ).matches ||
    window.navigator.standalone === true
  );
}


function burandoIsIOS() {
  return (
    /iphone|ipad|ipod/i.test(
      navigator.userAgent
    )
  );
}


function burandoIsAndroid() {
  return /android/i.test(
    navigator.userAgent
  );
}


function burandoShowInstallButton() {
  const button =
    document.getElementById(
      "installAdminAppBtn"
    );

  if (!button) return;

  if (burandoIsStandalone()) {
    button.classList.add("hidden");
    return;
  }

  if (
    burandoInstallPrompt ||
    burandoIsIOS() ||
    burandoIsAndroid()
  ) {
    button.classList.remove("hidden");
  }
}


function burandoOpenInstallModal() {
  const modal =
    document.getElementById(
      "burandoInstallModal"
    );

  const iosSteps =
    document.getElementById(
      "iosInstallSteps"
    );

  const nativeBtn =
    document.getElementById(
      "nativeInstallBtn"
    );

  const text =
    document.getElementById(
      "burandoInstallText"
    );

  if (!modal) return;

  if (burandoIsIOS()) {

    iosSteps?.classList.remove("hidden");

    nativeBtn?.classList.add("hidden");

    if (text) {
      text.textContent =
        "iPhone’da BURANDO Admin’ni Home Screen’ga qo‘shing.";
    }

  } else if (burandoInstallPrompt) {

    iosSteps?.classList.add("hidden");

    nativeBtn?.classList.remove("hidden");

    if (text) {
      text.textContent =
        "BURANDO Admin alohida ilovadek ochiladi.";
    }

  } else {

    iosSteps?.classList.add("hidden");

    nativeBtn?.classList.add("hidden");

    if (text) {
      text.textContent =
        "Brauzer menyusidan Add to Home Screen / Install app ni tanlang.";
    }
  }

  modal.classList.remove("hidden");
}


function burandoCloseInstallModal() {
  document
    .getElementById(
      "burandoInstallModal"
    )
    ?.classList.add("hidden");
}


async function burandoInstallAdminApp() {
  if (!burandoInstallPrompt) {
    burandoOpenInstallModal();
    return;
  }

  burandoInstallPrompt.prompt();

  const choice =
    await burandoInstallPrompt.userChoice;

  if (
    choice.outcome === "accepted"
  ) {
    toast(
      "✅ BURANDO Admin o‘rnatildi"
    );
  }

  burandoInstallPrompt = null;

  burandoCloseInstallModal();

  burandoShowInstallButton();
}


window.addEventListener(
  "beforeinstallprompt",
  event => {

    event.preventDefault();

    burandoInstallPrompt = event;

    burandoShowInstallButton();
  }
);


window.addEventListener(
  "appinstalled",
  () => {

    burandoInstallPrompt = null;

    document
      .getElementById(
        "installAdminAppBtn"
      )
      ?.classList.add("hidden");

    toast(
      "✅ BURANDO Admin telefoningizga qo‘shildi"
    );
  }
);


document.addEventListener(
  "DOMContentLoaded",
  () => {

    const installButton =
      document.getElementById(
        "installAdminAppBtn"
      );

    installButton
      ?.addEventListener(
        "click",
        burandoOpenInstallModal
      );


    document
      .getElementById(
        "nativeInstallBtn"
      )
      ?.addEventListener(
        "click",
        burandoInstallAdminApp
      );


    document
      .getElementById(
        "closeInstallModal"
      )
      ?.addEventListener(
        "click",
        burandoCloseInstallModal
      );


    document
      .getElementById(
        "installModalOk"
      )
      ?.addEventListener(
        "click",
        burandoCloseInstallModal
      );


    document
      .getElementById(
        "burandoInstallModal"
      )
      ?.addEventListener(
        "click",
        event => {

          if (
            event.target.id ===
            "burandoInstallModal"
          ) {
            burandoCloseInstallModal();
          }
        }
      );


    burandoShowInstallButton();


    // Service Worker
    if (
      "serviceWorker" in navigator
    ) {
      navigator.serviceWorker
        .register(
          "/admin-worker.js", {scope:"/admin"}
        )
        .catch(error => {
          console.warn(
            "Service worker:",
            error
          );
        });
    }
  }
);


if (!adminKey) showLogin();
else document.addEventListener("DOMContentLoaded", async function start() {
  if (!adminKey) {
    showLogin();
    return;
  }

  try {
    await api("/api/admin/session");

    showAdmin();

    await loadProducts();
  }
  catch (_) {
    sessionStorage.removeItem(
      "burandoAdminKey"
    );

    adminKey = "";

    showLogin();
  }
});
