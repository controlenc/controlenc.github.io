import Api from "../../../Api.js";
import { buildUrl, ConfirmDialog, go, InfoDialog, loadSearchParams } from "../../../Components.js";
import MainNav from "../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/persona/profesor';
  }

  isGranted(permission) {
    return this.api.auth.isGranted(permission);
  }

  async getProfesorNuevo() {
    const response = await this.api.getRequest(
      `${this.prefix}/getProfesorNuevo.php`
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async getProfesor(profesorId) {
    const response = await this.api.getRequest(
      buildUrl(`${this.prefix}/getProfesor.php`, {profesorId})
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async addProfesor(documentoId, nombre, telefonos, correos, loginId, archived, materias) {
    const body = {
      'profesor': { documentoId, nombre, telefonos, correos, loginId, archived },
      'materias': materias
    };
    const response = await this.api.postRequest(
      `${this.prefix}/addProfesor.php`, body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async setProfesor(id, documentoId, nombre, telefonos, correos, loginId, archived, materias) {
    const body = {
      'profesor': { id, documentoId, nombre, telefonos, correos, loginId, archived },
      'materias': materias
    };
    const response = await this.api.postRequest(
      `${this.prefix}/setProfesor.php`, body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async delProfesor(profesorId) {
    const body = { profesorId };
    const response = await this.api.postRequest(
      `${this.prefix}/delProfesor.php`, body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
}

class ViewModel {
  /** @param {Model} model */
  constructor(model) {
    this.model = model;
    this.info = new InfoDialog();
    this.info.register();
    Api.SetAlert(async (message) => this.info.open(message));

    this.confirm = new ConfirmDialog();
    this.confirm.register();

    this.params = loadSearchParams();
    this.id = this.params.profesorId ?? null;
    this.documentoId = ko.observable('');
    this.nombre = ko.observable('');

    this.telefono = ko.observable('');
    this.telefonos = ko.observableArray([]);

    this.correo = ko.observable('');
    this.correos = ko.observableArray([]);

    this.loginId = ko.observable(null);
    this.usuarios = ko.observableArray([]);

    this.archived = ko.observable(false);

    this.ofertas = ko.observableArray([]);
    this.oferta = ko.observable(null);

    this.canCreate = (this.id === null && this.model.isGranted('CrearProfesores'));
    this.canUpdate = (this.id !== null && this.model.isGranted('EditarProfesores'));
    this.canDelete = (this.id !== null && this.model.isGranted('BorrarProfesores'));

    this.title = ko.observable('Profesor');
    this.mode = (this.canCreate || this.canUpdate) ? 'edit' : 'read';
    this.refresh();
  }

  async goEdit() {
    if (this.id) {
      go(`profesor.html`, { profesorId: this.id });
    } else {
      await this.info.open(`La entidad no tiene id.`);
      this.goBack();
    }
  }

  goBack() {
    go('profesores.html');
  }

  async refresh() {
    if (this.id !== null) {
      const response = await this.model.getProfesor(this.id);
      if (response?.data && response?.data.profesor) {
        this.documentoId(response?.data.profesor.documentoId);
        this.nombre(response?.data.profesor.nombre);

        this.title('Profesor: ' + this.nombre());

        this.telefono('');
        this.telefonos(response?.data.profesor.telefonos);

        this.correo('');
        this.correos(response?.data.profesor.correos);

        this.usuarios(response?.data.usuarios);
        this.loginId(response?.data.profesor.loginId);

        this.archived(response?.data.profesor.archived);

        this.ofertas(response?.data?.ofertas?.map((oferta) => {
          return {
            id: oferta.id,
            nombre: oferta.nombre,
            materias: oferta?.materias?.sort((a, b) => b.checked - a.checked || a.nombre.localeCompare(b.nombre)).map((m) => ({ id: m.id, nombre: m.nombre, checked: ko.observable(m.checked) }))
          }
        }).filter(oferta=>oferta.materias) ?? []);
        this.oferta(null);
      } else {
        await this.info.open(response?.message ?? `No recibio el profesor ${this.id}.`);
        this.goBack();
      }
    } else {
      const response = await this.model.getProfesorNuevo();
      this.usuarios(response?.data.usuarios);
      this.ofertas(response?.data?.ofertas?.map((oferta) => {
        return {
          id: oferta.id,
          nombre: oferta.nombre,
          materias: oferta.materias.sort((a, b) => b.checked - a.checked || a.nombre.localeCompare(b.nombre)).map((m) => ({ id: m.id, nombre: m.nombre, checked: ko.observable(m.checked) }))
        }
      }) ?? []);
      this.oferta(null);
    }
  }

  addTelefono(form) {
    const telefono = this.telefono();
    if (telefono && !this.telefonos().find(v => v == telefono)) {
      this.telefonos.push(telefono);
    }
    this.telefono('');
    form.reset();
  }

  delTelefono(index) {
    this.telefonos.splice(index, 1);
  }

  addCorreo(form) {
    const correo = this.correo();
    if (correo && !this.correos().find(v => v == correo)) {
      this.correos.push(correo);
    }
    this.correo('');
    form.reset();
  }

  delCorreo(index) {
    this.correos.splice(index, 1);
  }

  getMateriasIds() {
    const materiaIds = [];
    for (const oferta of this.ofertas()) {
      for (const materia of oferta.materias) {
        if (materia.checked()) {
          materiaIds.push(materia.id);
        }
      }
    }
    return materiaIds.sort((a, b) => a - b);
  }

  getNombresMaterias() {
    const materias = [];
    for (const oferta of this.ofertas()) {
      for (const materia of oferta.materias) {
        if (materia.checked()) {
          materias.push(`${oferta.nombre}: ${materia.nombre}`);
        }
      }
    }
    return materias.sort((a, b) => a.localeCompare(b));
  }

  async save() {
    if ((this.id === null && !this.canCreate) || (this.id !== null && !this.canUpdate)) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }
    if (this.telefono()) {
      this.telefonos.push(this.telefono());
      this.telefono('');
    }
    if (this.correo()) {
      this.correos.push(this.correo());
      this.correo('');
    }
    const response = (this.id === null)
      ? await this.model.addProfesor(
        this.documentoId(),
        this.nombre(),
        this.telefonos(),
        this.correos(),
        this.loginId(),
        this.archived(),
        this.getMateriasIds()
      )
      : await this.model.setProfesor(
        this.id,
        this.documentoId(),
        this.nombre(),
        this.telefonos(),
        this.correos(),
        this.loginId(),
        this.archived(),
        this.getMateriasIds()
      );
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (response?.data?.created) {
      this.id = response?.data?.id;
      this.goEdit();
    }
  }
  async remove() {
    if (!this.canDelete) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }
    if (!await this.confirm.open(`¿Esta seguro de eliminar '${this.nombre()}'?`)) {
      return;
    }
    const response = await this.model.delProfesor(this.id);
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (response?.data?.deleted) {
      this.goBack();
    }
  }
  cancel() {
    this.goBack();
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Model(new Api())));