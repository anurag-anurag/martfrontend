import { useState } from 'react';
import { Pencil,Plus,Search } from 'lucide-react';
import { send } from '../../services/api.js';
import { Field,useAction,useAdmin,Select } from '../../components/ui/index.jsx';
import { PasswordField } from '../../components/common/auth-shell.jsx';
import { Data,ModalForm,Page,Panel,Table,status } from '../../components/admin/shared.jsx';

const permissionsFor = row => ({reports:row.permissions?.reports ?? row.role==='Admin',returns:row.permissions?.returns ?? false});
export function Staff({ user }) {
  const query=useAdmin('users','/admin/users');
  const action=useAction();
  const [selected,setSelected]=useState(null),[dialog,setDialog]=useState(''),[filter,setFilter]=useState('');
  const close=()=>{setDialog('');setSelected(null);};
  const edit=(kind,row)=>{setSelected(row);setDialog(kind);};
  return <Page title="Staff" description="Issue staff accounts, assign permissions and revoke sessions." actions={<button className="primary" onClick={()=>edit('form',{})}><Plus size={18}/> Add team member</button>}>
    <Panel title="Staff accounts" aside={<div className="search small-search"><Search size={17}/><input aria-label="Search staff" placeholder="Name, email or role" value={filter} onChange={event=>setFilter(event.target.value)}/></div>}>
      <Data query={query} loading="staff">{rows=><Table rows={rows.filter(row=>[row.name,row.email,row.role].some(value=>value.toLowerCase().includes(filter.toLowerCase().trim())))} columns={[
        ['Name','name'],['Email','email'],['Role','role'],['Status',row=>status(row.active?'active':'inactive')],
        ['Permissions',row=>row.role==='Owner'?'Full access':row.role==='Admin'?(permissionsFor(row).reports?'Reports assigned':'Operations'):row.role==='Cashier'?(permissionsFor(row).returns?'POS and returns':'POS'):'Stock and purchases'],
        ['',row=>row._id!==user._id && row.role!=='Owner' && <div className="flex flex-wrap gap-2"><button className="secondary" onClick={()=>edit('form',row)}><Pencil size={14}/> Edit</button><button className="secondary" onClick={()=>edit('status',row)}>{row.active?'Deactivate':'Activate'}</button></div>]
      ]}/>}</Data>
    </Panel>
    {dialog==='form' && <StaffForm row={selected} onClose={close}/>}
    {dialog==='status' && <ModalForm title={selected.active?'Deactivate staff account':'Activate staff account'} onClose={close} button={selected.active?'Deactivate':'Activate'} onSubmit={()=>action(()=>send('/admin/users/'+selected._id,{active:!selected.active},'PUT'),selected.active?'Staff access revoked':'Staff access restored')}>
      <p className="text-sm text-muted">{selected.active?'End active sessions for ':'Restore sign-in for '}{selected.name}.</p>
    </ModalForm>}
  </Page>;
}
function StaffForm({ row,onClose }) {
  const action=useAction();
  const [role,setRole]=useState(row.role||'Admin');
  const [grants,setGrants]=useState(permissionsFor({...row,role:row.role||'Admin'}));
  return <ModalForm fullscreenMobile subtitle={row._id ? row.email : 'Team permissions'} title={row._id?'Edit staff account':'Create a staff account'} onClose={onClose} onSubmit={values=>{
    const payload={name:values.name,email:values.email,role,permissions:{reports:role==='Admin'&&grants.reports,returns:role==='Cashier'&&grants.returns},...(values.password&&{password:values.password})};
    return action(()=>send('/admin/users'+(row._id?'/'+row._id:''),payload,row._id?'PUT':'POST'),row._id?'Staff account updated':'Staff account created');
  }}>
    <Field placeholder="Priya Sharma" label="Full name" name="name" defaultValue={row.name} required/>
    <Field placeholder="staff@example.com" label="Email" name="email" defaultValue={row.email} required type="email"/>
    <PasswordField placeholder="Use at least 12 characters" label={row._id?'New password (optional)':'Password (at least 12 characters)'} name="password" minLength={12} required={!row._id} autoComplete="new-password"/>
    <Field label="Role"><Select value={role} onChange={event=>setRole(event.target.value)}><option>Admin</option><option>Cashier</option><option>Inventory Manager</option></Select></Field>
    {role==='Admin' && <label><input type="checkbox" checked={grants.reports} onChange={event=>setGrants({...grants,reports:event.target.checked})}/> Allow financial reports</label>}
    {role==='Cashier' && <label><input type="checkbox" checked={grants.returns} onChange={event=>setGrants({...grants,returns:event.target.checked})}/> Allow returns and refunds</label>}
  </ModalForm>;
}
