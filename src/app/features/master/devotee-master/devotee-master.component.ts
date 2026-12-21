import { Component } from '@angular/core';
import { MemberMasterComponent } from '../member-master/member-master.component';

@Component({
  selector: 'app-devotee-master',
  standalone: true,
  imports: [MemberMasterComponent],
  templateUrl: './devotee-master.component.html',
  styleUrl: './devotee-master.component.css'
})
export class DevoteeMasterComponent {

}
