import Api from "../Api.js";
import Options from "../Options.js";

class Link {
  /** 
   * @param {string} name 
   * @param {string} url 
   * @param {string[]} permissions
   */
  constructor(name, url, permissions = []) {
    this.name = name;
    this.url = url;
    this.permissions = permissions;
  }
}

class Category {
  /** 
   * @param {string} name 
   * @param {Link[]} links
   */
  constructor(name, links = []) {
    this.name = name;
    this.links = links;
  }
}

const categories = [
  new Category(
    'Sistema', [
    new Link(
      'Usuarios',
      `${Options.HttpRoot}/paginas/sistema/usuarios.html`,
      ['LeerUsuarios', 'CrearUsuarios', 'BorrarUsuarios', 'EditarUsuarios']
    ),
  ]),
  new Category(
    'Academico', [
    new Link(
      'Ofertas',
      `${Options.HttpRoot}/paginas/academico/ofertas.html`,
      ['LeerOfertas', 'CrearOfertas', 'BorrarOfertas', 'EditarOfertas']
    ),
    new Link(
      'Materias',
      `${Options.HttpRoot}/paginas/academico/materias.html`,
      ['LeerMaterias', 'CrearMaterias', 'BorrarMaterias', 'EditarMaterias']
    ),
    new Link(
      'Planes',
      `${Options.HttpRoot}/paginas/academico/planes.html`,
      ['LeerPlanes', 'CrearPlanes', 'BorrarPlanes', 'EditarPlanes']
    ),
    new Link(
      'Periodos',
      `${Options.HttpRoot}/paginas/academico/periodos.html`,
      ['LeerPeriodos', 'CrearPeriodos', 'BorrarPeriodos', 'EditarPeriodos']
    ),
  ]
  ),
  new Category(
    'Personas', [
    new Link(
      'Profesores',
      `${Options.HttpRoot}/paginas/persona/profesores.html`,
      ['LeerProfesores', 'CrearProfesores', 'EditarProfesores', 'BorrarProfesores']
    ),
    new Link(
      'Estudiantes',
      `${Options.HttpRoot}/paginas/persona/estudiantes.html`,
      ['LeerEstudiantes', 'CrearEstudiantes', 'EditarEstudiantes', 'BorrarEstudiantes', 'InscribirEstudiantes', 'CalificarEstudiantes']
    ),
    new Link(
      'Calificaciones',
      `${Options.HttpRoot}/paginas/persona/estudiante/calificaciones.html`,
      ['LeerCalificaciones', 'CrearCalificaciones', 'EditarCalificaciones', 'BorrarCalificaciones', 'InscribirCalificaciones', 'CalificarCalificaciones']
    ),
  ]
  ),
  new Category(
    'Reportes', [
    new Link(
      'Inscripciones',
      `${Options.HttpRoot}/paginas/reportes/inscripciones/`,
      ['LeerReportes']
    ),
    new Link(
      'Hoja de Asistencias',
      `${Options.HttpRoot}/paginas/reportes/hoja-de-asistencias/`,
      ['LeerReportes']
    ),
    new Link(
      'Histórico de oferta cursada',
      `${Options.HttpRoot}/paginas/reportes/historico-de-oferta-cursada/`,
      ['LeerReportes']
    ),
    new Link(
      'Récords Academicos',
      `${Options.HttpRoot}/paginas/reportes/records-academicos/`,
      ['LeerReportes']
    ),
    new Link(
      'Inscritos en Periodo',
      `${Options.HttpRoot}/paginas/reportes/inscritos-en-periodo/`,
      ['LeerReportes']
    ),
  ]
  ),
  new Category(
    'Personal', [
    new Link(
      'Mis Calificaciones',
      `${Options.HttpRoot}/paginas/persona/profesor/calificaciones.html`,
      ['CalificarMisMaterias']
    ),
    new Link(
      'Mi Contraseña',
      `${Options.HttpRoot}/paginas/sistema/perfil.html`,
      []
    )
  ]),
];

class Model {
  /**
   * @param {Api} api 
   */
  constructor(api) {
    this.api = api;
  }
  get categories() {
    const nonEmpty = [];
    for (const category of categories) {
      const links = category.links.filter((link) => link.permissions.length === 0 || this.api.auth.isGrantedAny(link.permissions));
      if (links.length) {
        nonEmpty.push(new Category(category.name, links));
      }
    }
    return nonEmpty;
  }
  logout() {
    this.api.auth.logout();
  }
}

const template = `<button class="hamburguer" popovertarget="mainMenu" aria-label='OpenMenu'>&#9776;</button>
<div id="mainMenu" popover>
  <button class="hamburguer" popovertarget="mainMenu" popovertargetaction="hide" aria-label='CloseMenu'>&#9776;</button>
  <nav>
    <ul data-bind="foreach: categories">
      <li>
        <details name="navCategory">
          <summary data-bind='text: name'></summary>
          <ul data-bind="foreach: links">
            <li><a data-bind='text: name, attr: {href:url}'></a></li>
          </ul>
        </details>
      </li>
    </ul>
    <a href='#' data-bind='click: logout'>Salir</a>
  </nav>
</div>`;

export default class ViewModel {
  static register(name) {
    ko.components.register(
      name,
      {
        'viewModel': ViewModel,
        'template': template
      }
    );
  }
  logout() {
    this.model.logout();
    return false;
  }
  constructor(params) {
    this.model = new Model(params.root.model.api);
    this.categories = this.model.categories;
  }
}
