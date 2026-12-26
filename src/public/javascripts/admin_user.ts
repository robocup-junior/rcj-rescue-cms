interface UserSummary {_id:string;username:string;email?:string;displayEmail?:string;admin:boolean;superDuperAdmin:boolean;emailNotification:boolean}
interface UserScope extends angular.IScope {userName?:string;userPass:string;userEmail?:string;userAuthAdmin:boolean;userAuthSuper:boolean;emailNotification?:boolean;users?:UserSummary[];addUser():void;removeUser(user:UserSummary):void;go(path:string):void}
var app = angular.module("AdminUser", ['ngTouch','pascalprecht.translate', 'ngCookies']);
app.controller("AdminUserController", ['$scope', '$http', function ($scope: UserScope, $http: angular.IHttpService) {
    
    updateUserList()
    

    $scope.addUser = function () {
        var newUser = {
            username: $scope.userName,
            password: $scope.userPass,
            email: $scope.userEmail,
            admin: $scope.userAuthAdmin,
            superDuperAdmin: $scope.userAuthSuper,
            emailNotification: $scope.emailNotification,
            competitions: []
        }
        $http.post("/api/users", newUser).then(function (response) {
            updateUserList()
        }, function (error: BrowserHttpError) {
            console.log(error)
        })
    }

    $scope.removeUser = function (user: UserSummary) {
        swal({
            title: "Remove user?",
            text: "Are you sure you want to remove the user: " +
                user.username + '?',
            type: "warning",
            showCancelButton: true,
            confirmButtonText: "Remove it!",
            confirmButtonColor: "#ec6c62"
        }).then((result) => {
            if (result.value) {
            $http.delete("/api/users/" + user._id).then(function (response) {
                updateUserList()
            }, function (error: BrowserHttpError) {
                console.log(error)
            })
            }
        })
    }
    
    $scope.go = function (path: string) {
        window.location.href = path
    }

    function updateUserList() {
        $http.get<UserSummary[]>("/api/users").then(function (response) {
            $scope.users = response.data.map(function (user) {
                user.displayEmail = user.email ? user.email : "N/A";
                return user;
            })
        })
        $scope.userAuthAdmin= false
        $scope.userAuthSuper= false
        $scope.userPass = generatePass();
    }

    function generatePass() {
        var letters = 'abcdefghijklmnopqrstuvwxyz';
        var numbers = '0123456789';

        var string  = letters + letters.toUpperCase() + numbers;

        var len = 10;
        var password='';
        

        for (var i = 0; i < len; i++) {
            password += string.charAt(Math.floor(Math.random() * string.length));
        }
        return password;
    }
}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
