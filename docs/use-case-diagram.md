# ProfLink Use Case Diagram

```mermaid
flowchart LR
    student["Student"]
    blockPresident["Block President"]
    departmentAdmin["Department Admin"]
    superAdmin["Super Admin"]
    chairperson["Department Chairperson"]

    subgraph profLink["ProfLink"]
        browseDirectory["Search and Browse Professor Directory"]
        viewContacts["View Consented Contact Details"]
        buildSchedule["View and Build a Weekly Schedule"]
        viewCalendar["View University Calendar"]
        submitAccess["Submit Block President Access Request"]

        login["Log In"]
        viewOfficeDirectory["View Student Services Office Directory"]
        messages["View and Send Messages"]

        manageDepartment["Manage Department Professor Data"]
        addProfessor["Add Professor"]
        removeProfessor["Remove Professor"]
        reviewAccess["Review Block President Access Requests"]

        manageAll["Manage All System Data"]
        publishSchedule["Provide Published Class Schedules"]
    end

    student --> browseDirectory
    student --> buildSchedule
    student --> viewCalendar
    student --> submitAccess

    browseDirectory -. "includes" .-> viewContacts

    blockPresident --> login
    blockPresident --> viewOfficeDirectory
    blockPresident --> messages
    blockPresident --> viewCalendar

    departmentAdmin --> login
    departmentAdmin --> manageDepartment
    departmentAdmin --> viewOfficeDirectory
    departmentAdmin --> messages

    superAdmin --> login
    superAdmin --> manageAll
    superAdmin --> reviewAccess
    superAdmin --> viewOfficeDirectory
    superAdmin --> messages

    chairperson --> publishSchedule

    manageDepartment -. "includes" .-> addProfessor
    manageDepartment -. "includes" .-> removeProfessor
    manageAll -. "includes" .-> manageDepartment
    manageAll -. "includes" .-> reviewAccess

    buildSchedule -. "reads" .-> publishSchedule
```

## Actor and Scope Notes

- **Student:** No login. Public access is limited to professor discovery, schedule planning, and the university calendar.
- **Block President:** Must log in and be approved for access. Office Directory access is limited to the president's own block's college.
- **Department Admin:** Manages professor data only for their assigned department and may access the restricted office directory.
- **Super Admin:** Full system access, including access-request review and unrestricted administration.
- **Department Chairperson:** Supplies published class schedules. The schedule builder is read-only and does not create or edit schedules.
- **Consent rule:** Email, Facebook, and mobile values are returned only when that field's consent flag is enabled.
