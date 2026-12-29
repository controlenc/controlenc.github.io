export class ConfirmDialog {
  static Template(elementId = 'confirmDialog') {
    return `<dialog id="${elementId}"><pre>¿Estas seguro?</pre><form method="dialog"><button value="true">Si</button><button value="false">No</button></form></dialog>`;
  }
  /** 
   * @param {string} componentName 
   * @param {string} elementId
   */
  static Register(componentName = 'confirm-dialog', elementId = 'confirmDialog') {
    if (ko.components.isRegistered(componentName)) {
      return;
    }
    ko.components.register(
      componentName,
      {
        'viewModel': ConfirmDialog,
        'template': ConfirmDialog.Template(elementId),
      }
    );
  }
  static Open(elementId = 'confirmDialog', message = '¿Estas seguro?') {
    const dialog = document.getElementById(elementId);
    if (!dialog) {
      return window.confirm(message);
    }
    dialog.querySelector('pre').textContent = message;
    dialog.returnValue = ''; // reset
    return new Promise(resolve => {
      dialog.addEventListener('close', () => resolve(dialog.returnValue.toLowerCase() === 'true'), { once: true });
      dialog.showModal();
    });
  }

  /** 
   * @param {string} elementId 
   * @param {string} componentName
   */
  constructor(elementId = 'confirmDialog', componentName = 'confirm-dialog') {
    this.elementId = elementId;
    this.componentName = componentName;
  }
  template() {
    return ConfirmDialog.Template(this.elementId);
  }
  register() {
    if (ko.components.isRegistered(this.componentName)) {
      return;
    }
    ko.components.register(
      this.componentName,
      {
        'viewModel': { instance: this },
        'template': this.template(),
      }
    );
  }
  open(message = '¿Estas seguro?') {
    return ConfirmDialog.Open(this.elementId, message);
  }
}

export class InfoDialog {
  static Template(elementId = 'infoDialog') {
    return `<dialog id="${elementId}" closedby="any"><pre>Mensaje</pre><form method="dialog"><button value="true">Entendido</button></form></dialog>`;
  }
  /** 
   * @param {string} componentName 
   * @param {string} elementId
   */
  static Register(componentName = 'info-dialog', elementId = 'infoDialog') {
    if (ko.components.isRegistered(componentName)) {
      return;
    }
    ko.components.register(
      componentName,
      {
        'viewModel': InfoDialog,
        'template': InfoDialog.Template(elementId),
      }
    );
  }
  static Open(elementId = 'infoDialog', message = '¿Estas seguro?') {
    const dialog = document.getElementById(elementId);
    if (!dialog) {
      return window.alert(message);
    }
    dialog.querySelector('pre').textContent = message;
    dialog.returnValue = ''; // reset
    return new Promise(resolve => {
      dialog.addEventListener('close', () => resolve(dialog.returnValue.toLowerCase() === 'true'), { once: true });
      dialog.showModal();
    });
  }

  /** 
   * @param {string} elementId 
   * @param {string} componentName
   */
  constructor(elementId = 'infoDialog', componentName = 'info-dialog') {
    this.elementId = elementId;
    this.componentName = componentName;
  }
  template() {
    return InfoDialog.Template(this.elementId);
  }
  register() {
    if (ko.components.isRegistered(this.componentName)) {
      return;
    }
    ko.components.register(
      this.componentName,
      {
        'viewModel': { instance: this },
        'template': this.template(),
      }
    );
  }
  open(message = '¿Estas seguro?') {
    return InfoDialog.Open(this.elementId, message);
  }
}

export class CalificacionViewModel {
  constructor(value) {
    this.initVal = value;
    this.value = ko.observable(this.initVal);
    this.value.subscribe(newVal => {
      if (this.initVal && !this.value()) {
        this.value(this.initVal);
      }
    });
  }
  isDirty() {
    return this.value() != this.initVal;
  }
}

export class CsvBlob {
  static Template() {
    return `<!-- ko if: href() --><a data-bind="attr: {download: name, title: name, href: href()}, text: name"></a><!-- /ko -->`
  }

  /** 
   * @param {string} componentName 
   * @param {string} elementId
   */
  static Register(componentName = 'csv-blob') {
    if (ko.components.isRegistered(componentName)) {
      return;
    }
    ko.components.register(
      componentName,
      {
        'viewModel': CsvBlob,
        'template': CsvBlob.Template(),
      }
    );
  }

  constructor(params) {
    this.csv = params.csv;
    this.name = params.name || "documento.csv";
    this.objectURL = ko.observable(null);
  }

  href() {
    const buildDocument = (rows) => {
      return rows.map(r => Array.isArray(r) ?
        r.map(c => (typeof c === 'string' || c instanceof String) ? `"${c}"` : c).join(",") : r).join("\n");
    };

    if (this.csv) {
      const blobType = { "type": "text/csv;charset=utf8;" };
      const csv = ko.isObservable(this.csv) ? this.csv() : this.csv;
      let blob = null;
      if (typeof (csv) === "string")
        blob = new Blob([csv], blobType);
      else if (Array.isArray(csv))
        blob = new Blob([buildDocument(csv)], blobType);
      else
        console.warn("Documento en formato incorrecto.", { csv });
      if (blob) {
        this.dispose();
        this.objectURL(URL.createObjectURL(blob));
      }
    } else {
      console.error("Parametro csv no encontrado.");
    }
    return this.objectURL();
  }

  dispose() {
    if (this.objectURL())
      URL.revokeObjectURL(this.objectURL());
    this.objectURL(null);
  }
};

export function saveSearchParams(variables = {}) {
  const p = new URLSearchParams();
  for (const variable in variables) {
    if (variables[variable]) {
      p.append(variable, variables[variable]);
    }
  }
  const pathname = p.size
    ? `${window.location.pathname}?${p.toString()}`
    : `${window.location.pathname}`;
  history.replaceState(variables, '', pathname);
}

export function loadSearchParams() {
  let variables = {};
  const p = new URLSearchParams(window.location.search);
  p.forEach((value, variable) => {
    if (value.trim() != "") {
      const isNumber = Number.isFinite(Number(value));
      if (isNumber) {
        const isInt = /^[-+]?\d+$/.test(value);
        value = isInt ? parseInt(value) : parseFloat(value);
      }
      variables[variable] = value;
    }
  });
  return variables;
}

export function buildUrl(url, variables = {}) {
  const p = new URLSearchParams();
  for (const variable in variables) {
    if (variables[variable]) {
      p.append(variable, variables[variable]);
    }
  }
  return p.size ? `${url}?${p.toString()}` : `${url}`;
}

export function go(url, variables = {}) {
  window.location = buildUrl(url, variables);
}