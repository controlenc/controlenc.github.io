import Api from "../../../Api.js";
import { buildUrl, ConfirmDialog, go, InfoDialog, loadSearchParams } from "../../../Components.js";
import MainNav from "../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/persona/estudiante';
  }

  isGranted(permission) {
    return this.api.auth.isGranted(permission);
  }

  async getEstudiante(estudianteId) {
    const response = await this.api.getRequest(
      buildUrl(`${this.prefix}/getEstudiante.php`, { estudianteId })
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async addEstudiante(documentoId, nombre, telefonos, correos, archived) {
    const body = {
      'estudiante': { documentoId, nombre, telefonos, correos, archived },
    };
    const response = await this.api.postRequest(
      `${this.prefix}/addEstudiante.php`, body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async setEstudiante(id, documentoId, nombre, telefonos, correos, archived) {
    const body = {
      'estudiante': { id, documentoId, nombre, telefonos, correos, archived },
    };
    const response = await this.api.postRequest(
      `${this.prefix}/setEstudiante.php`, body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }

  async delEstudiante(estudianteId) {
    const body = { estudianteId };
    const response = await this.api.postRequest(
      `${this.prefix}/delEstudiante.php`, body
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
    this.id = this.params.estudianteId ?? null;

    this.documentoId = ko.observable('');
    this.nombre = ko.observable('');

    this.telefono = ko.observable('');
    this.telefonos = ko.observableArray([]);

    this.correo = ko.observable('');
    this.correos = ko.observableArray([]);

    this.archived = ko.observable(false);

    this.inscripciones = ko.observableArray([]);

    this.canCreate = (this.id === null && this.model.isGranted('CrearEstudiantes'));
    this.canUpdate = (this.id !== null && this.model.isGranted('EditarEstudiantes'));
    this.canDelete = (this.id !== null && this.model.isGranted('BorrarEstudiantes'));

    this.canReadInscripciones = (this.id !== null && this.model.isGranted('LeerInscripciones'));
    this.canCreateInscripciones = (this.id !== null && this.model.isGranted('CrearInscripciones'));

    this.title = ko.observable('Estudiante');
    this.mode = (this.canCreate || this.canUpdate) ? 'edit' : 'read';
    this.refresh();
  }
  
  async goEdit() {
    if (this.id) {
      go(`estudiante.html`, { estudianteId: this.id });
    } else {
      await this.info.open(`La entidad no tiene id.`);
      this.goBack();
    }
  }

  goBack() {
    go('estudiantes.html');
  }

  async refresh() {
    if (this.id !== null) {
      const response = await this.model.getEstudiante(this.id);
      if (response?.data && response?.data.estudiante) {
        this.documentoId(response?.data.estudiante.documentoId);
        this.nombre(response?.data.estudiante.nombre);

        this.title('Estudiante: ' + this.nombre());

        this.telefono('');
        this.telefonos(response?.data.estudiante.telefonos);

        this.correo('');
        this.correos(response?.data.estudiante.correos);

        this.archived(response?.data.estudiante.archived);

        const ofertas = [];
        for (const oferta in response?.data?.inscripciones ?? []) {
          const planes = [];
          for (const plan in response?.data?.inscripciones[oferta] ?? []) {
            planes.push({
              'nombre': plan,
              'inscripciones': response?.data?.inscripciones[oferta][plan],
            });
          }
          ofertas.push({
            'nombre': oferta,
            'planes': planes,
          });
        }
        this.inscripciones(ofertas);

      } else {
        await this.info.open(response?.message ?? `No recibio el estudiante ${this.id}.`);
        this.goBack();
      }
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
      ? await this.model.addEstudiante(
        this.documentoId(),
        this.nombre(),
        this.telefonos(),
        this.correos(),
        this.archived(),
      )
      : await this.model.setEstudiante(
        this.id,
        this.documentoId(),
        this.nombre(),
        this.telefonos(),
        this.correos(),
        this.archived(),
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
    const response = await this.model.delEstudiante(this.id);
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

  getNombresInscripciones() {
    const inscripciones = [];
    for (const oferta of this.inscripciones()) {
      for (const plan of oferta.planes) {
        for (const inscripcion of plan.inscripciones) {
          inscripciones.push({
            nombre: `${oferta.nombre} - ${plan.nombre} - ${inscripcion.periodo}`,
            datos: inscripcion
          });
        }
      }
    }
    return inscripciones;
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Model(new Api())));