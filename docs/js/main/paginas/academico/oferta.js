import Api from "../../../Api.js";
import { buildUrl, ConfirmDialog, go, InfoDialog, loadSearchParams } from "../../../Components.js";
import MainNav from "../../../components/MainNav.js";

class Model {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/academico/oferta';
  }

  async getOferta(ofertaId) {
    const response = await this.api.getRequest(
      buildUrl(`${this.prefix}/getOferta.php`, { ofertaId })
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async addOferta(body) {
    const response = await this.api.postRequest(
      `${this.prefix}/addOferta.php`,
      body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async setOferta(body) {
    const response = await this.api.postRequest(
      `${this.prefix}/setOferta.php`,
      body
    );
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async delOferta(ofertaId) {
    const response = await this.api.postRequest(
      `${this.prefix}/delOferta.php`,
      { ofertaId }
    );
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
    this.id = this.params.ofertaId ?? null;
    this.nombre = ko.observable('');
    this.archived = ko.observable(false);

    this.title = ko.observable('Oferta Academica');
    this.canCreate = (this.id === null && this.api.auth.isGranted('CrearOfertas'));
    this.canUpdate = (this.id !== null && this.api.auth.isGranted('EditarOfertas'));
    this.canDelete = (this.id !== null && this.api.auth.isGranted('BorrarOfertas'));

    this.mode = (this.canCreate || this.canUpdate) ? 'edit' : 'read';
    this.refresh();
  }

  async goEdit() {
    if (this.id) {
      go(`oferta.html`, { ofertaId: this.id });
    } else {
      await this.info.open(`La entidad no tiene id.`);
      this.goBack();
    }
  }

  goBack() {
    go(`ofertas.html`);
  }

  async refresh() {
    if (this.id !== null) {
      const response = await this.model.getOferta(this.id);
      if (response?.data?.oferta) {
        this.nombre(response?.data.oferta.nombre);
        this.archived(response?.data.oferta.archived);
        this.title('Oferta Academica: ' + this.nombre());
      } else {
        await this.info.open(response?.message ?? `No existe la oferta ${this.id}.`);
        this.goBack();
      }
    }
  }

  async save() {
    if ((this.id === null && !this.canCreate) || (this.id !== null && !this.canUpdate)) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }
    const nombre = this.nombre();
    const archived = this.archived();
    const response = (this.id === null)
      ? await this.model.addOferta({
        'oferta': {
          'nombre': nombre,
          'archived': archived,
        }
      })
      : await this.model.setOferta({
        'oferta': {
          'id': this.id,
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