import Api from "../../../Api.js";
import { buildUrl, ConfirmDialog, go, InfoDialog, loadSearchParams } from "../../../Components.js";
import MainNav from "../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/academico/materia';
  }
  async getMateria(materiaId) {
    const response = await this.api.getRequest(
      buildUrl(`${this.prefix}/getMateria.php`, { materiaId })
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async addMateria(body) {
    const response = await this.api.postRequest(`${this.prefix}/addMateria.php`, body);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async setMateria(body) {
    const response = await this.api.postRequest(`${this.prefix}/setMateria.php`, body);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async delOferta(materiaId) {
    const body = {
      'materiaId': materiaId
    };
    const response = await this.api.postRequest(`${this.prefix}/delMateria.php`, body);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
}

class ViewModel {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.model = new Model(api);

    this.info = new InfoDialog();
    this.info.register();
    Api.SetAlert(async (message) => this.info.open(message));

    this.confirm = new ConfirmDialog();
    this.confirm.register();

    this.params = loadSearchParams();
    this.ofertaId = this.params.ofertaId ?? null;
    this.id = this.params.materiaId ?? null;
    this.nombre = ko.observable('');
    this.archived = ko.observable(false);

    this.title = ko.observable('Materia');
    this.canCreate = (this.id === null && this.api.auth.isGranted('CrearMaterias'));
    this.canUpdate = (this.id !== null && this.api.auth.isGranted('EditarMaterias'));
    this.canDelete = (this.id !== null && this.api.auth.isGranted('BorrarMaterias'));

    this.mode = (this.canCreate || this.canUpdate) ? 'edit' : 'read';
    this.refresh();
  }

  async goEdit() {
    if (this.id) {
      go(`materia.html`, { ofertaId: this.ofertaId, materiaId: this.id });
    } else {
      await this.info.open(`La entidad no tiene id.`);
      this.goBack();
    }
  }

  goBack() {
    go(`materias.html`, { ofertaId: this.ofertaId });
  }

  async refresh() {
    if (this.id !== null) {
      const response = await this.model.getMateria(this.id);
      if (response?.data && response?.data.materia) {
        this.nombre(response?.data.materia.nombre);
        this.archived(response?.data.materia.archived);
        this.title('Materia: ' + this.nombre());
      } else {
        await this.info.open(response?.message ?? `No recibio la materia ${this.id}.`);
        this.goBack();
      }
    }
  }

  async save() {
    if ((this.id === null && !this.canCreate) || (this.id !== null && !this.canUpdate)) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }
    const ofertaId = this.ofertaId;
    const nombre = this.nombre();
    const archived = this.archived();
    const response = (this.id === null)
      ? await this.model.addMateria({
        'materia': {
          'ofertaId': ofertaId,
          'nombre': nombre,
          'archived': archived,
        }
      })
      : await this.model.setMateria({
        'materia': {
          'materiaId': this.id,
          'ofertaId': ofertaId,
          'nombre': nombre,
          'archived': archived,
        }
      });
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
    const response = await this.model.delOferta(this.id);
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
ko.applyBindings(new ViewModel(new Api()));